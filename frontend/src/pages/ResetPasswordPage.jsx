import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AuthButton, AuthError, AuthField, AuthHeading, PasswordRules } from "../components/auth/AuthParts";
import AuthShell from "../components/auth/AuthShell";
import ServerWakeHint from "../components/auth/ServerWakeHint";
import { useAuth } from "../context/AuthContext";
import useLinkToken from "../hooks/useLinkToken";
import { resetPassword } from "../services/auth.service";
import { checkPassword } from "../utils/passwordRules";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { forgetSession } = useAuth();
  const token = useLinkToken();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(token ? "" : "This link is not complete. Open it from the email again.");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!checkPassword(password).every((rule) => rule.met)) {
      setError("Please meet all password requirements");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await resetPassword(token, password);
      toast.success("Password changed. Log in with the new one.");
      forgetSession(); // the reset has just ended it
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't change the password. Check your connection and try again.");
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Almost there" text="Choosing a new password signs you out on every device, in case someone else knew the old one.">
      <form onSubmit={handleSubmit}>
        <AuthHeading title="Choose a new password">You'll use it to log in from now on.</AuthHeading>
        <AuthError>{error}</AuthError>
        {token && (
          <>
            <AuthField
              label="New Password"
              type="password"
              autoComplete="new-password"
              required
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-10"
            />
            <PasswordRules password={password} />
            <AuthField
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              required
              maxLength={72}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
            <AuthButton type="submit" disabled={loading}>
              {loading ? "Saving..." : "Change password"}
            </AuthButton>
            <ServerWakeHint active={loading} />
          </>
        )}
        <p className="mt-8 text-center">
          <Link to="/forgot-password" className="font-semibold" style={{ color: "var(--primary)" }}>
            Ask for a new link
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
