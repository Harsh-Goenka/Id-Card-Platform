import CardObject from "./CardObject";
import { useEditor } from "../../context/EditorContext";

export default function ObjectLayer() {
  const { objects } = useEditor();

  return objects.map((object) => <CardObject key={object.id} object={object} />);
}
