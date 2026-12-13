import ServerWakeHint from "../components/auth/ServerWakeHint";

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { register } from "../services/auth.service";
import { motion } from "framer-motion";
import AuthShell from "../components/auth/AuthShell";
import GoogleSignInButton, {
  AuthDivider,
} from "../components/auth/GoogleSignInButton";
import {
  Eye,
  EyeOff,
} from "lucide-react";

export default function RegisterPage() {

  const navigate = useNavigate();

  const [form, setForm] = useState({

    name: "",

    email: "",

    password: "",

    confirmPassword: "",

  });

  const [loading, setLoading] =
    useState(false);

  const [showPassword, setShowPassword] =
    useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] = useState(false);

  const [error, setError] =
    useState("");

  const passwordRules = {
    minLength: form.password.length >= 8,
    uppercase: /[A-Z]/.test(form.password),
    lowercase: /[a-z]/.test(form.password),
    number: /[0-9]/.test(form.password),
    special: /[^A-Za-z0-9]/.test(form.password),
  };

  const passwordValid =
    passwordRules.minLength &&
    passwordRules.uppercase &&
    passwordRules.lowercase &&
    passwordRules.number &&
    passwordRules.special;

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

      await register({

        name: form.name,

        email: form.email,

        password: form.password,

      });

      toast.success(
        "Account created successfully!"
      );

      navigate("/login", {
        replace: true,
      });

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

            {/* Password */}

            <div className="mt-6">

              <label
                className="mb-2 block text-sm font-medium"
                style={{
                  color:"var(--heading)",
                }}
              >

                Password

              </label>

              <div className="relative">

                <input

                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }

                  name="password"

                  value={form.password}

                  onChange={handleChange}

                  required

                  placeholder="••••••••"

                  className="w-full rounded-2xl px-5 py-4 pr-14 outline-none transition"

                  style={{
                    background:"rgba(255,255,255,.65)",
                    border:"1px solid var(--border)",
                  }}

                />

                <button

                  type="button"

                  onClick={()=>
                    setShowPassword(
                      !showPassword
                    )
                  }

                  className="absolute right-5 top-1/2 -translate-y-1/2"

                  style={{
                    color:"var(--muted)",
                  }}

                >

                  {

                    showPassword

                    ?

                    <EyeOff size={20}/>

                    :

                    <Eye size={20}/>

                  }

                </button>

              </div>

            </div>

            {/* Password Requirements */}

            <div className="mt-3 space-y-1.5 text-sm">

              <p style={{ color: "var(--muted)" }}>
                Password must contain:
              </p>

              <p style={{
                color: passwordRules.minLength
                  ? "#15803D"
                  : "var(--muted)"
              }}>

                {passwordRules.minLength ? "✓" : "○"} At least 8 characters

              </p>

              <p style={{
                color: passwordRules.uppercase
                  ? "#15803D"
                  : "var(--muted)"
              }}>

                {passwordRules.uppercase ? "✓" : "○"} One uppercase letter

              </p>

              <p style={{
                color: passwordRules.lowercase
                  ? "#15803D"
                  : "var(--muted)"
              }}>

                {passwordRules.lowercase ? "✓" : "○"} One lowercase letter

              </p>

              <p style={{
                color: passwordRules.number
                  ? "#15803D"
                  : "var(--muted)"
              }}>

                {passwordRules.number ? "✓" : "○"} One number

              </p>

              <p style={{
                color: passwordRules.special
                  ? "#15803D"
                  : "var(--muted)"
              }}>

                {passwordRules.special ? "✓" : "○"} One special character

              </p>

            </div>

            {/* Confirm Password */}

            <div className="mt-6">

              <label
                className="mb-2 block text-sm font-medium"
                style={{
                  color:"var(--heading)",
                }}
              >

                Confirm Password

              </label>

              <div className="relative">

                <input

                  type={
                    showConfirmPassword
                      ? "text"
                      : "password"
                  }

                  name="confirmPassword"

                  value={form.confirmPassword}

                  onChange={handleChange}

                  required

                  placeholder="••••••••"

                  className="w-full rounded-2xl px-5 py-4 pr-14 outline-none transition"

                  style={{
                    background:"rgba(255,255,255,.65)",
                    border:"1px solid var(--border)",
                  }}

                />

                <button

                  type="button"

                  onClick={()=> 
                    setShowConfirmPassword(
                      !showConfirmPassword
                    )
                  }

                  className="absolute right-5 top-1/2 -translate-y-1/2"

                  style={{
                    color:"var(--muted)",
                  }}

                >

                  {

                    showConfirmPassword

                    ?

                    <EyeOff size={20}/>

                    :

                    <Eye size={20}/>

                  }

                </button>

              </div>

            </div>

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
    </AuthShell>
  );

}