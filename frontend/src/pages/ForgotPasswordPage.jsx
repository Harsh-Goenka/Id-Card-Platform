import { useState } from "react";
import { Link } from "react-router-dom";
import { AuthButton, AuthError, AuthField, AuthHeading } from "../components/auth/AuthParts";
import AuthShell from "../components/auth/AuthShell";
import CheckInbox from "../components/auth/CheckInbox";
import ServerWakeHint from "../components/auth/ServerWakeHint";
import { forgotPassword } from "../services/auth.service";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't send the request. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="It happens to everyone" text="Your projects and card designs stay exactly as you left them.">
      {sent ? (
        <CheckInbox title="Check your inbox" onResend={() => forgotPassword(email)}>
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
