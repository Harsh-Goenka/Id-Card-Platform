import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { AuthButton, AuthError, AuthField, AuthHeading } from "../components/auth/AuthParts";
import AuthShell from "../components/auth/AuthShell";
import CheckInbox from "../components/auth/CheckInbox";
import GoogleSignInButton, { AuthDivider } from "../components/auth/GoogleSignInButton";
import ServerWakeHint from "../components/auth/ServerWakeHint";
import { useAuth } from "../context/AuthContext";
import useLoginAfterConfirm from "../hooks/useLoginAfterConfirm";
import { login as loginService, resendVerification } from "../services/auth.service";
import { errorMessage } from "../utils/errorMessage";

export default function LoginPage() {
  const { login } = useAuth();
  const { state, search } = useLocation();
  const [form, setForm] = useState({ email: state?.email || "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [watch, setWatch] = useState("");
  const backToForm = () => setWatch("");
  const loginAfterConfirm = useLoginAfterConfirm(form, backToForm);

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await loginService(form);
      toast.success("Welcome back!");
      login(response.data.user); // PublicRoute then opens the right page
    } catch (err) {
      if (err.response?.data?.code === "EMAIL_NOT_VERIFIED") {
        setWatch(err.response.data.data.watch);
      } else {
        setError(errorMessage(err, "Couldn't log you in. Please try again."));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      text="Pick up where you left off. Your projects, card designs and the live demo are waiting."
    >
      {watch ? (
        <CheckInbox
          title="Confirm your email first"
          justSent={false}
          onResend={() => resendVerification(form.email)}
          watch={watch}
          usedTitle="Email confirmed"
          usedText="Taking you to your dashboard..."
          onUsed={loginAfterConfirm}
          onBack={backToForm}
          backLabel="Back to log in"
        >
          Open the link we sent to <strong>{form.email}</strong> to open your account.
        </CheckInbox>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col">
          <AuthHeading title="Log in to Card Engine">
            Enter your credentials to continue managing projects and generating ID cards.
          </AuthHeading>
          <AuthError>{error}</AuthError>
          <AuthField
            label="Email Address"
            type="email"
            name="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            required
            placeholder="john@example.com"
            className="mt-10"
          />
          <AuthField
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            required
            placeholder="••••••••"
            className="mt-7"
          />
          <p className="mt-3 text-right text-sm">
            <Link
              to="/forgot-password"
              state={{ email: form.email }}
              className="inline-block py-2 font-semibold"
              style={{ color: "var(--primary)" }}
            >
              Forgot your password?
            </Link>
          </p>
          <AuthButton type="submit" disabled={loading} className="mt-6">
            {loading ? "Signing In..." : "Login"}
          </AuthButton>
          <ServerWakeHint active={loading} />
          <AuthDivider />
          <GoogleSignInButton text="signin_with" />
          <p className="mt-8 text-center" style={{ color: "var(--muted)" }}>
            Don&apos;t have an account?{" "}
            <Link
              to={{ pathname: "/register", search }}
              state={{ email: form.email }}
              className="font-semibold"
              style={{ color: "var(--primary)" }}
            >
              Create one
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
