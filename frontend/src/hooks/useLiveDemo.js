import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { startDemo } from "../services/auth.service";
import { createSampleProject } from "../services/project.service";

/**
 * Opens a ready-to-generate sample project.
 * Signed-in users get it added to their account; visitors get a
 * temporary guest session (no sign-up needed).
 */
export default function useLiveDemo() {
  const navigate = useNavigate();
  const { user, login } = useAuth();
  const [starting, setStarting] = useState(false);

  const launch = async () => {
    if (starting) return;

    setStarting(true);

    try {
      let projectId;

      if (user) {
        const response = await createSampleProject();
        projectId = response.data._id;
      } else {
        const response = await startDemo();
        login(response.data.user);
        projectId = response.data.projectId;
      }

      toast.success("Live demo ready. Press Generate to export the cards.");
      navigate(`/projects/${projectId}`);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Couldn't open the demo. Please try again in a moment."
      );
    } finally {
      setStarting(false);
    }
  };

  return { launch, starting };
}
