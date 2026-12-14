import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AuthButton, AuthError, AuthHeading } from "../components/auth/AuthParts";
import AuthShell from "../components/auth/AuthShell";
import ServerWakeHint from "../components/auth/ServerWakeHint";
import useLinkToken from "../hooks/useLinkToken";
import { verifyEmail } from "../services/auth.service";
import { errorMessage } from "../utils/errorMessage";

/** Starts afresh when another link is opened in the same tab. */
export default function VerifyEmailPage() {
  const token = useLinkToken();

  return <VerifyEmail key={token} token={token} />;
}

function VerifyEmail({ token }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(token ? "" : "This link is not complete. Open it from the email again.");

  // A button and not an automatic request: some mail scanners open every
  // link, which would use it up before its owner sees it.
  const confirm = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await verifyEmail(token);
      toast.success("Email confirmed. Log in here, or carry on where you signed up.");
      navigate("/login", { replace: true, state: { email: response.data.email } });
    } catch (err) {
      setError(errorMessage(err, "Couldn't confirm your email. Please try again."));
      setLoading(false);
    }
  };

  return (
    <AuthShell title="One last step" text="Confirming your address keeps your account yours, and lets you reset your password later.">
      <AuthHeading title="Confirm your email">
        If you just signed up for Card Engine, confirm your address to open your account. If you didn't, close this page.
      </AuthHeading>
      <AuthError>{error}</AuthError>
      {token && (
        <AuthButton type="button" onClick={confirm} disabled={loading}>
          {loading ? "Confirming..." : "Confirm my email"}
        </AuthButton>
      )}
      <ServerWakeHint active={loading} />
      <p className="mt-8 text-center">
        <Link to="/login" className="font-semibold" style={{ color: "var(--primary)" }}>
          Go to log in
        </Link>
      </p>
    </AuthShell>
  );
}
