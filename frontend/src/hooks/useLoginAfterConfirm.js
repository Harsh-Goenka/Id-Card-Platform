import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { login as loginService } from "../services/auth.service";

/**
 * Logs in with what was typed on this page, once the email is confirmed. The
 * confirmation itself never signs anyone in: this page knows the password.
 */
export default function useLoginAfterConfirm({ email, password }, onFail) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { login } = useAuth();

  return async () => {
    try {
      const response = await loginService({ email, password });
      login(response.data.user); // PublicRoute then opens the right page
    } catch {
      // For example, the password was changed on the other device.
      toast.success("Email confirmed. Please log in.");
      onFail?.();
      navigate({ pathname: "/login", search }, { replace: true, state: { email } });
    }
  };
}
