import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/AuthContext";
import { googleLogin } from "../../services/auth.service";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

let scriptPromise;

const loadGoogleScript = () => {
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }

  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = resolve;
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("Google script failed to load"));
      };
      document.head.appendChild(script);
    });
  }

  return scriptPromise;
};

/**
 * "Continue with Google" button (Google Identity Services).
 * Renders nothing in production when VITE_GOOGLE_CLIENT_ID is not set.
 */
export default function GoogleSignInButton({
  text = "continue_with",
}) {
  const navigate = useNavigate();
  const { login } = useAuth();
  const containerRef = useRef(null);
  const [signingIn, setSigningIn] = useState(false);

  // Keep the latest handlers without re-initialising Google on each render.
  const handlersRef = useRef({ navigate, login });

  useEffect(() => {
    handlersRef.current = { navigate, login };
  }, [navigate, login]);

  useEffect(() => {
    if (!CLIENT_ID) return;

    let cancelled = false;

    const handleCredential = async ({ credential }) => {
      setSigningIn(true);

      try {
        const response = await googleLogin(credential);
        handlersRef.current.login(response.data.user);
        toast.success(`Welcome, ${response.data.user.name.split(" ")[0]}!`);
        handlersRef.current.navigate("/dashboard", { replace: true });
      } catch (error) {
        toast.error(
          error.response?.data?.message ||
            "Google sign-in didn't work. Please try again."
        );
      } finally {
        setSigningIn(false);
      }
    };

    loadGoogleScript()
      .then(() => {
        if (cancelled || !containerRef.current) return;

        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: handleCredential,
          ux_mode: "popup",
        });

        window.google.accounts.id.renderButton(containerRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          logo_alignment: "center",
          width: Math.min(400, containerRef.current.offsetWidth || 400),
        });
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Couldn't load Google sign-in. Check your connection.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [text]);

  if (!CLIENT_ID) {
    if (!import.meta.env.DEV) return null;

    return (
      <p
        className="rounded-2xl px-5 py-3 text-center text-sm"
        style={{
          border: "1px dashed var(--border)",
          color: "var(--muted)",
        }}
      >
        Google sign-in: set VITE_GOOGLE_CLIENT_ID to enable
      </p>
    );
  }

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className="flex min-h-[44px] w-full justify-center"
        style={{
          opacity: signingIn ? 0.5 : 1,
          pointerEvents: signingIn ? "none" : "auto",
        }}
      />
      {signingIn && (
        <p
          className="mt-2 text-center text-sm"
          style={{ color: "var(--muted)" }}
        >
          Signing you in...
        </p>
      )}
    </div>
  );
}

export function AuthDivider() {
  return (
    <div className="my-7 flex items-center gap-4">
      <div className="h-px flex-1" style={{ background: "var(--border)" }} />
      <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--muted)" }}>
        or
      </span>
      <div className="h-px flex-1" style={{ background: "var(--border)" }} />
    </div>
  );
}
