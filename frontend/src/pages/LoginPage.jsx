import ServerWakeHint from "../components/auth/ServerWakeHint";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login as loginService, resendVerification } from "../services/auth.service";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";
import { motion } from "framer-motion";
import AuthShell from "../components/auth/AuthShell";
import CheckInbox from "../components/auth/CheckInbox";
import GoogleSignInButton, {
  AuthDivider,
} from "../components/auth/GoogleSignInButton";
export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await loginService(form);
      login(response.data.user);
      toast.success("Welcome back!");
      navigate("/dashboard", {
        replace: true,
      });
    } catch (err) {
      if (err.response?.data?.code === "EMAIL_NOT_VERIFIED") {
        setUnconfirmed(true);
        return;
      }

      toast.error(
        err.response?.data?.message ||
        "Login failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      text="Pick up where you left off. Your projects, card designs and the live demo are waiting."
    >
      {unconfirmed ? (
        <CheckInbox
          title="Confirm your email first"
          justSent={false}
          onResend={() => resendVerification(form.email)}
        >
          Open the link we sent to <strong>{form.email}</strong>, then come back and log in.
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
    Log in to Card Engine
  </h2>

  <p
    className="mt-5 leading-8"
    style={{
      color: "var(--muted)",
    }}
  >
    Enter your credentials to continue managing
    projects and generating ID cards.
  </p>

  {error && (

    <div
      className="mt-8 rounded-2xl px-5 py-4"
      style={{
        background: "#FEF2F2",
        border: "1px solid #FECACA",
        color: "#991B1B",
      }}
    >
      {error}
    </div>

  )}

  {/* Email */}

  <div className="mt-10">

    <label
      className="mb-2 block text-sm font-medium"
      style={{
        color: "var(--heading)",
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
      className="w-full rounded-2xl px-5 py-4 outline-none transition-all duration-300"
      style={{
        background: "rgba(255,255,255,.65)",
        border: "1px solid var(--border)",
      }}
      onFocus={(e)=>{
        e.target.style.borderColor="var(--primary)";
      }}
      onBlur={(e)=>{
        e.target.style.borderColor="var(--border)";
      }}
    />

  </div>

  {/* Password */}

  <div className="mt-7">

    <label
      className="mb-2 block text-sm font-medium"
      style={{
        color: "var(--heading)",
      }}
    >
      Password
    </label>

    <input
      type="password"
      name="password"
      value={form.password}
      onChange={handleChange}
      required
      placeholder="••••••••"
      className="w-full rounded-2xl px-5 py-4 outline-none transition-all duration-300"
      style={{
        background: "rgba(255,255,255,.65)",
        border: "1px solid var(--border)",
      }}
      onFocus={(e)=>{
        e.target.style.borderColor="var(--primary)";
      }}
      onBlur={(e)=>{
        e.target.style.borderColor="var(--border)";
      }}
    />

    <p className="mt-3 text-right text-sm">
      <Link
        to="/forgot-password"
        className="inline-block py-2 font-semibold"
        style={{ color: "var(--primary)" }}
      >
        Forgot your password?
      </Link>
    </p>

  </div>

  {/* Button */}

  <motion.button

    disabled={loading}

    type="submit"

    className="mt-6 rounded-2xl py-4 text-white font-medium"

    style={{
      background:"var(--primary)",
      boxShadow:"var(--shadow-md)",
    }}

  >

    {

      loading

      ?

      "Signing In..."

      :

      "Login"

    }

  </motion.button>

  <ServerWakeHint active={loading} />

  <AuthDivider />

  <GoogleSignInButton text="signin_with" />

  {/* Bottom */}

  <div
    className="mt-8 text-center"
    style={{
      color:"var(--muted)",
    }}
  >

    Don't have an account?

    {" "}

    <Link

      to="/register"

      className="font-semibold"

      style={{
        color:"var(--primary)",
      }}

    >

      Create one

    </Link>

  </div>

</form>
      )}
    </AuthShell>
  );
}