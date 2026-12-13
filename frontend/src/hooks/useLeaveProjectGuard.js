import { useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router-dom";
import { toast } from "sonner";
import { useEditor } from "../context/EditorContext";
import { saveLayoutOnExit } from "../services/project.service";

/**
 * Guards every way out of the editor:
 *  - in-app navigation, browser Back/Forward, mouse & touchpad back
 *    gestures  -> custom confirmation dialog (saves, then leaves)
 *  - closing the tab / reload -> the browser's own "Leave site?" prompt,
 *    plus a keepalive save of any unsaved changes
 */
export default function useLeaveProjectGuard({ enabled = true } = {}) {
  const { project, objects, dirty, saveProject } = useEditor();
  const [leaving, setLeaving] = useState(false);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      enabled &&
      currentLocation.pathname !== nextLocation.pathname
  );

  // Latest values for the window event handlers.
  const latest = useRef({ enabled, project, objects, dirty, saveProject });

  useEffect(() => {
    latest.current = { enabled, project, objects, dirty, saveProject };
  }, [enabled, project, objects, dirty, saveProject]);

  useEffect(() => {
    const handleBeforeUnload = (event) => {
      // The API client clears the token right before redirecting to the
      // login page when a session expires; don't block that redirect.
      if (!latest.current.enabled) return;
      if (!localStorage.getItem("accessToken")) return;

      event.preventDefault();
      event.returnValue = "";
    };

    const handlePageHide = () => {
      const { project, objects, dirty } = latest.current;

      if (project && dirty) {
        saveLayoutOnExit(project._id, objects);
      }
    };

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "hidden" &&
        latest.current.dirty
      ) {
        latest.current.saveProject().catch(() => {});
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const confirmLeave = async () => {
    if (blocker.state !== "blocked") return;

    setLeaving(true);

    try {
      await saveProject();
      blocker.proceed();
    } catch {
      toast.error(
        "Your latest changes couldn't be saved. Check your connection and try again."
      );
      setLeaving(false);
    }
  };

  const cancelLeave = () => {
    if (blocker.state === "blocked") {
      blocker.reset();
    }
  };

  return {
    open: blocker.state === "blocked",
    leaving,
    confirmLeave,
    cancelLeave,
  };
}
