import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AuthButton, AuthError, AuthField, AuthHeading } from "../components/auth/AuthParts";
import AuthShell from "../components/auth/AuthShell";
import CheckInbox from "../components/auth/CheckInbox";
import ServerWakeHint from "../components/auth/ServerWakeHint";
import { useAuth } from "../context/AuthContext";
import { forgotPassword } from "../services/auth.service";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { forgetSession } = useAuth();
  const [email, setEmail] = useState("");
  const [watch, setWatch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await forgotPassword(email);
      setWatch(response.data.watch);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't send the request. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleUsed = () => {
    toast.success("Password changed. Log in with the new one.");
    forgetSession(); // the reset has just ended it
    navigate("/login", { replace: true });
  };

  return (
    <AuthShell title="It happens to everyone" text="Your projects and card designs stay exactly as you left them.">
      {watch ? (
        <CheckInbox
          title="Check your inbox"
          onResend={() => forgotPassword(email)}
          watch={watch}
          usedTitle="Password changed"
          usedText="Taking you to the log-in page..."
          onUsed={handleUsed}
        >
          If <strong>{email}</strong> has an account, a link to choose a new password is on its way. It works for 1 hour.
        </CheckInbox>
      ) : (
        <form onSubmit={handleSubmit}>
          <AuthHeading title="Reset your password">
            Enter the email you signed up with, and we'll send you a link to choose a new password.
          </AuthHeading>
          <AuthError>{error}</AuthError>
          <AuthField
            label="Email Address"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-10"
          />
          <AuthButton type="submit" disabled={loading}>
            {loading ? "Sending..." : "Send reset link"}
          </AuthButton>
          <ServerWakeHint active={loading} />
          <p className="mt-8 text-center">
            <Link to="/login" className="font-semibold" style={{ color: "var(--primary)" }}>
              Back to log in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
