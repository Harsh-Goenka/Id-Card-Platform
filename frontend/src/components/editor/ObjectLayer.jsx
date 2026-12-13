import CardObject from "./CardObject";
import { useEditor } from "../../context/EditorContext";
import { objectsOnSide } from "../../lib/render/cardRenderer";

export default function ObjectLayer({ side = "front" }) {
  const { objects } = useEditor();

  return objectsOnSide(objects, side).map((object) => (
    <CardObject key={object.id} object={object} />
  ));
}
