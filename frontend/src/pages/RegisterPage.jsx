import ServerWakeHint from "../components/auth/ServerWakeHint";

import { useState } from "react";
import { Link } from "react-router-dom";
import { register, resendVerification } from "../services/auth.service";
import { motion } from "framer-motion";
import AuthShell from "../components/auth/AuthShell";
import { AuthField, PasswordRules } from "../components/auth/AuthParts";
import CheckInbox from "../components/auth/CheckInbox";
import useLoginAfterConfirm from "../hooks/useLoginAfterConfirm";
import { checkPassword } from "../utils/passwordRules";
import GoogleSignInButton, {
  AuthDivider,
} from "../components/auth/GoogleSignInButton";

export default function RegisterPage() {

  const [form, setForm] = useState({

    name: "",

    email: "",

    password: "",

    confirmPassword: "",

  });

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [watch, setWatch] = useState("");
  const loginAfterConfirm = useLoginAfterConfirm(form);

  const passwordValid =
    checkPassword(form.password).every((rule) => rule.met);

  const handleChange = (e) => {

    setForm({

      ...form,

      [e.target.name]: e.target.value,

    });

  };

  const handleSubmit = async (e) => {

    e.preventDefault();

    setError("");

    if (form.name.trim().length < 2) {
      setError("Name must be at least 2 characters");
      return;
    }

    if (form.name.trim().length > 50) {
      setError("Name cannot exceed 50 characters");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError("Please enter a valid email address");
      return;
    }

    if (!passwordValid) {
      setError("Please meet all password requirements");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);

    try {

      const response = await register({

        name: form.name,

        email: form.email,

        password: form.password,

      });

      setWatch(response.data.watch);

    } catch (err) {

      setError(
        err.response?.data?.message ||
        "Registration failed"
      );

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
        >
          We sent an email to <strong>{form.email}</strong>. Open the link in it to finish signing up.
        </CheckInbox>
      ) : (
      <form
            onSubmit={handleSubmit}
            className="flex flex-col"
          >

            <h2
              className="text-3xl font-semibold sm:text-4xl"
              style={{
                color: "var(--heading)",
              }}
            >

              Create your account

            </h2>

            <p
              className="mt-5 leading-8"
              style={{
                color: "var(--muted)",
              }}
            >

              Create your account to start building
              professional ID card projects.

            </p>

            {error && (

              <div

                className="mt-8 rounded-2xl px-5 py-4"

                style={{
                  background:"#FEF2F2",
                  border:"1px solid #FECACA",
                  color:"#991B1B",
                }}

              >

                {error}

              </div>

            )}

            {/* Name */}

            <div className="mt-10">

              <label
                className="mb-2 block text-sm font-medium"
                style={{
                  color:"var(--heading)",
                }}
              >

                Full Name

              </label>

              <input

                type="text"

                name="name"

                value={form.name}

                onChange={handleChange}

                required

                placeholder="John Doe"

                className="w-full rounded-2xl px-5 py-4 outline-none transition"

                style={{
                  background:"rgba(255,255,255,.65)",
                  border:"1px solid var(--border)",
                }}

              />

            </div>

            {/* Email */}

            <div className="mt-6">

              <label
                className="mb-2 block text-sm font-medium"
                style={{
                  color:"var(--heading)",
                }}
              >

                Email Address

              </label>

              <input

                type="email"

                name="email"

                value={form.email}

                onChange={handleChange}

                required

                placeholder="john@example.com"

                className="w-full rounded-2xl px-5 py-4 outline-none transition"

                style={{
                  background:"rgba(255,255,255,.65)",
                  border:"1px solid var(--border)",
                }}

              />

            </div>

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

            <AuthField
              label="Confirm Password"
              type="password"
              name="confirmPassword"
              autoComplete="new-password"
              maxLength={72}
              value={form.confirmPassword}
              onChange={handleChange}
              required
              placeholder="••••••••"
            />

            {/* Button */}

            <motion.button

              disabled={loading}

              type="submit"

              className="mt-10 rounded-2xl py-4 font-medium text-white"

              style={{
                background:"var(--primary)",
                boxShadow:"var(--shadow-md)",
              }}

            >

              {

                loading

                ?

                "Creating Account..."

                :

                "Create Account"

              }

            </motion.button>

  <ServerWakeHint active={loading} />

            <AuthDivider />

            <GoogleSignInButton text="signup_with" />

            <div

              className="mt-8 text-center"

              style={{
                color:"var(--muted)",
              }}

            >

              Already have an account?

              {" "}

              <Link

                to="/login"

                className="font-semibold"

                style={{
                  color:"var(--primary)",
                }}

              >

                Sign In

              </Link>

            </div>

          </form>
      )}
    </AuthShell>
  );

}