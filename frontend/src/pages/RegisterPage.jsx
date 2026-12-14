import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AuthButton, AuthError, AuthField, AuthHeading, ConfirmPassword, PasswordRules } from "../components/auth/AuthParts";
import AuthShell from "../components/auth/AuthShell";
import CheckInbox from "../components/auth/CheckInbox";
import GoogleSignInButton, { AuthDivider } from "../components/auth/GoogleSignInButton";
import ServerWakeHint from "../components/auth/ServerWakeHint";
import useLoginAfterConfirm from "../hooks/useLoginAfterConfirm";
import { register, resendVerification } from "../services/auth.service";
import { errorMessage } from "../utils/errorMessage";
import { checkPassword } from "../utils/passwordRules";

const findProblem = ({ name, email, password, confirmPassword }) => {
  const { length } = name.trim();

  if (length < 2) return "Name must be at least 2 characters";
  if (length > 50) return "Name cannot exceed 50 characters";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Please enter a valid email address";
  if (!checkPassword(password).every((rule) => rule.met)) return "Please meet all password requirements";
  if (password !== confirmPassword) return "Passwords do not match";
  return "";
};

export default function RegisterPage() {
  const { state, search } = useLocation();
  const [form, setForm] = useState({
    name: "",
    email: state?.email || "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [emailTaken, setEmailTaken] = useState(false);
  const [watch, setWatch] = useState("");
  const loginAfterConfirm = useLoginAfterConfirm(form);

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
    setError("");
    if (event.target.name === "email") setEmailTaken(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const problem = findProblem(form);
    setError(problem);
    setEmailTaken(false);
    if (problem) return;

    setLoading(true);

    try {
      const { name, email, password } = form;
      const response = await register({ name, email, password });
      setWatch(response.data.watch);
    } catch (err) {
      if (err.response?.data?.code === "EMAIL_TAKEN") {
        setEmailTaken(true);
      } else {
        setError(errorMessage(err, "Couldn't create your account. Please try again."));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Your first batch of cards is minutes away"
      text="Every new account comes with a demo project of 24 students, ready to generate."
    >
      {watch ? (
        <CheckInbox
          title="Check your inbox"
          onResend={() => resendVerification(form.email)}
          watch={watch}
          usedTitle="Email confirmed"
          usedText="Taking you to your dashboard..."
          onUsed={loginAfterConfirm}
          onBack={() => setWatch("")}
          loginEmail={form.email}
        >
          We sent an email to <strong>{form.email}</strong>. Open the link in it to finish signing up.
        </CheckInbox>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col">
          <AuthHeading title="Create your account">
            Create your account to start building professional ID card projects.
          </AuthHeading>
          <AuthError>{error}</AuthError>
          <AuthField
            label="Full Name"
            name="name"
            autoComplete="name"
            value={form.name}
            onChange={handleChange}
            required
            placeholder="John Doe"
            className="mt-10"
          />
          <AuthField
            label="Email Address"
            type="email"
            name="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            required
            placeholder="john@example.com"
          />
          <AuthField
            label="Password"
            type="password"
            name="password"
            autoComplete="new-password"
            maxLength={72}
            value={form.password}
            onChange={handleChange}
            required
            placeholder="••••••••"
          />
          <PasswordRules password={form.password} />
          <ConfirmPassword
            label="Confirm Password"
            name="confirmPassword"
            password={form.password}
            value={form.confirmPassword}
            onChange={handleChange}
            placeholder="••••••••"
          />
          {/* Next to the button, so it is in view on a phone as well. */}
          <AuthError>
            {emailTaken && (
              <>
                <p>This email already has an account.</p>
                <p className="mt-1 flex flex-wrap gap-x-6 font-semibold underline">
                  <Link to={{ pathname: "/login", search }} state={{ email: form.email }} className="py-2">
                    Log in instead
                  </Link>
                  <Link to="/forgot-password" state={{ email: form.email }} className="py-2">
                    Reset password
                  </Link>
                </p>
              </>
            )}
          </AuthError>
          <AuthButton type="submit" disabled={loading}>
            {loading ? "Creating Account..." : "Create Account"}
          </AuthButton>
          <p className="mt-4 text-center text-sm" style={{ color: "var(--muted)" }}>
            See what we store, and what never leaves your device, in our{" "}
            <Link to="/privacy" target="_blank" className="font-semibold" style={{ color: "var(--primary)" }}>
              privacy policy
            </Link>
            .
          </p>
          <ServerWakeHint active={loading} />
          <AuthDivider />
          <GoogleSignInButton text="signup_with" />
          <p className="mt-8 text-center" style={{ color: "var(--muted)" }}>
            Already have an account?{" "}
            <Link
              to={{ pathname: "/login", search }}
              state={{ email: form.email }}
              className="font-semibold"
              style={{ color: "var(--primary)" }}
            >
              Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
