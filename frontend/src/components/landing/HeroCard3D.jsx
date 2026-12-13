import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { CARD_H, CARD_W, SAMPLE_ROWS, drawBack, drawFront, loadCardFonts } from "./cardTextures";

const CARD_WIDTH = 3.4;
const CARD_HEIGHT = (CARD_WIDTH * CARD_H) / CARD_W;
const DEPTH = 0.028;
const FLIP_MS = 1100;
const DECK = 7; // cards behind the front one, fanned out on scroll

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;

const textureFrom = (canvas, renderer) => {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
};

/** A soft round shadow, drawn once, laid under the deck. */
const shadowTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, "rgba(31,36,32,0.22)");
  gradient.addColorStop(1, "rgba(31,36,32,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
};

/**
 * The hero's 3D ID card. It leans toward the pointer, flips to the row named
 * by `index`, and fans out into a deck as `spreadRef.current` goes 0 → 1.
 */
export default function HeroCard3D({ index, spreadRef, reducedMotion, onReady }) {
  const mountRef = useRef(null);
  const apiRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    let disposed = false;
    let frame = 0;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;
    scene.environmentIntensity = 0.55;

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    camera.position.set(0, 0, 10.5);

    const key = new THREE.DirectionalLight("#ffffff", 0.9);
    key.position.set(-3, 4, 6);
    scene.add(key, new THREE.AmbientLight("#ffffff", 0.9));

    const disposables = [renderer, pmrem, environment];
    const track = (item) => {
      disposables.push(item);
      return item;
    };

    const body = track(new RoundedBoxGeometry(CARD_WIDTH, CARD_HEIGHT, DEPTH, 4, 0.11));
    const face = track(new THREE.PlaneGeometry(CARD_WIDTH, CARD_HEIGHT));
    const edgeMaterial = track(
      new THREE.MeshPhysicalMaterial({ color: "#F6F4EF", roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25 })
    );

    // The printed faces show their colours exactly, as they'd come off the printer.
    const faceMaterial = (texture, tint) =>
      track(
        new THREE.MeshBasicMaterial({ map: texture, color: tint, transparent: true, alphaTest: 0.5, toneMapped: false })
      );

    /** One card: body plus front and back faces. */
    const makeCard = (frontTexture, backTexture, tint = "#FFFFFF") => {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(body, edgeMaterial));
      const front = new THREE.Mesh(face, faceMaterial(frontTexture, tint));
      front.position.z = DEPTH / 2 + 0.0015;
      const back = new THREE.Mesh(face, faceMaterial(backTexture, tint));
      back.position.z = -DEPTH / 2 - 0.0015;
      back.rotation.y = Math.PI;
      group.add(front, back);
      return { group, front };
    };

    let main = null;
    let fronts = [];
    const deck = [];
    const stage = new THREE.Group();
    scene.add(stage);

    const shadow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(6.5, 2.2)),
      track(new THREE.MeshBasicMaterial({ map: track(shadowTexture()), transparent: true, depthWrite: false }))
    );
    shadow.position.set(0, -CARD_HEIGHT / 2 - 0.55, -0.6);
    shadow.rotation.x = -Math.PI / 2.4;
    stage.add(shadow);

    // Pointer lean, flip and spread state.
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const stageOffset = { x: 0, y: 0 };
    let baseZ = 8.4;
    const flip = { start: 0, from: 0, active: false, swapped: true, next: 0 };
    let shownIndex = 0;
    let visible = true;
    let spread = 0;

    const setFront = (rowIndex) => {
      main.front.material.map = fronts[rowIndex % fronts.length];
      main.front.material.needsUpdate = true;
      shownIndex = rowIndex;
    };

    apiRef.current = {
      show(rowIndex) {
        if (!main || rowIndex === shownIndex) return;
        if (reducedMotion) {
          setFront(rowIndex);
          return;
        }
        flip.start = performance.now();
        flip.active = true;
        flip.swapped = false;
        flip.next = rowIndex;
        wake();
      },
    };

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = mount;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Keep the whole fanned deck in view on narrow, tall boxes.
      baseZ = width / height < 1.1 ? 9.6 : 8.4;
      // On wide layouts the spreadsheet overlaps the lower left: nudge the card up and right.
      const wide = window.innerWidth >= 1024;
      stageOffset.x = wide ? 0.35 : 0;
      stageOffset.y = wide ? 0.45 : 0;
      camera.updateProjectionMatrix();
      wake();
    };

    const layoutDeck = () => {
      const mid = (DECK - 1) / 2;
      deck.forEach((card, i) => {
        const offset = i - mid;
        // Stacked: a neat pile straight behind the front card.
        const sx = 0;
        const sy = 0;
        const sz = -0.05 - 0.035 * i;
        // Fanned: spread like a hand of cards behind it.
        const fx = offset * 0.62;
        const fy = -Math.abs(offset) * 0.16 + 0.35;
        const fz = -0.9 - Math.abs(offset) * 0.12;
        card.group.position.set(lerp(sx, fx, spread), lerp(sy, fy, spread), lerp(sz, fz, spread));
        card.group.rotation.set(0, lerp(0, -offset * 0.06, spread), lerp(offset * 0.012, -offset * 0.09, spread));
      });
    };

    let running = false;
    const wake = () => {
      if (!running && visible && !disposed) {
        running = true;
        frame = requestAnimationFrame(tick);
      }
    };

    const tick = (now) => {
      if (disposed) return;
      let moving = false;

      // Lean toward the pointer (eased, so it feels weighty).
      pointer.x += (pointer.tx - pointer.x) * 0.08;
      pointer.y += (pointer.ty - pointer.y) * 0.08;
      if (Math.abs(pointer.tx - pointer.x) > 0.0005 || Math.abs(pointer.ty - pointer.y) > 0.0005) moving = true;

      const targetSpread = reducedMotion ? 0.35 : spreadRef?.current ?? 0;
      const nextSpread = spread + (targetSpread - spread) * 0.12;
      if (Math.abs(nextSpread - spread) > 0.0005) moving = true;
      spread = nextSpread;

      let spin = 0;
      if (flip.active) {
        const t = Math.min(1, (now - flip.start) / FLIP_MS);
        spin = easeInOut(t) * Math.PI * 2;
        // Swap rows while the back faces the viewer.
        if (!flip.swapped && t > 0.5) {
          setFront(flip.next);
          flip.swapped = true;
        }
        if (t >= 1) {
          flip.active = false;
          spin = 0;
        }
        moving = true;
      }

      if (main) {
        main.group.rotation.set(pointer.y * 0.22 - spread * 0.08, pointer.x * 0.32 + spin, 0);
        main.group.position.set(0, lerp(0, -0.35, easeOut(spread)), 0);
        stage.rotation.set(pointer.y * 0.05, pointer.x * 0.08, 0);
        stage.position.set(stageOffset.x * (1 - spread), stageOffset.y, 0);
        // Pull back as the deck fans out so the whole hand stays in frame.
        camera.position.z = baseZ + easeOut(spread) * 2.6;
        layoutDeck();
      }

      renderer.render(scene, camera);

      if (moving) {
        frame = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const onPointer = (event) => {
      if (reducedMotion) return;
      const rect = mount.getBoundingClientRect();
      pointer.tx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      pointer.ty = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
      wake();
    };
    const onLeave = () => {
      pointer.tx = 0;
      pointer.ty = 0;
      wake();
    };
    const onScroll = () => wake();

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    observer.observe(mount);
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(mount);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });

    loadCardFonts().then(() => {
      if (disposed) return;
      const back = track(textureFrom(drawBack(), renderer));
      fronts = SAMPLE_ROWS.map((row) => track(textureFrom(drawFront(row), renderer)));

      for (let i = 0; i < DECK; i += 1) {
        // Cards further back sit a touch darker, for depth.
        const card = makeCard(fronts[(i + 1) % fronts.length], back, "#E8E5DE");
        deck.push(card);
        stage.add(card.group);
      }
      main = makeCard(fronts[0], back);
      stage.add(main.group);
      resize();
      onReady?.();
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      sizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      disposables.forEach((item) => item.dispose?.());
      renderer.domElement.remove();
      apiRef.current = null;
    };
  }, [reducedMotion, spreadRef, onReady]);

  useEffect(() => {
    apiRef.current?.show(index);
  }, [index]);

  return <div ref={mountRef} className="h-full w-full" />;
}
