import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { checkPassword } from "../../utils/passwordRules";

/** Heading and one line of text, as on the log-in and sign-up forms. */
export function AuthHeading({ title, children }) {
  return (
    <>
      <h2 className="text-3xl font-semibold sm:text-4xl" style={{ color: "var(--heading)" }}>
        {title}
      </h2>
      <p className="mt-5 leading-8" style={{ color: "var(--muted)" }}>
        {children}
      </p>
    </>
  );
}

export function AuthError({ children }) {
  if (!children) return null;

  return (
    <div
      role="alert"
      className="mt-8 rounded-2xl px-5 py-4"
      style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#991B1B" }}
    >
      {children}
    </div>
  );
}

export function AuthField({ label, type = "text", className = "mt-6", error, ...input }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-medium" style={{ color: "var(--heading)" }}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && visible ? "text" : type}
          className={`w-full rounded-2xl px-5 py-4 outline-none transition ${isPassword ? "pr-14" : ""}`}
          style={{ background: "rgba(255,255,255,.65)", border: "1px solid var(--border)" }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute right-1.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center"
            style={{ color: "var(--muted)" }}
          >
            {visible ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-2 text-sm" style={{ color: "#991B1B" }}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Says "Passwords do not match" on leaving the field, and stops once they do. */
export function ConfirmPassword({ password, value, ...input }) {
  const [left, setLeft] = useState(false);

  return (
    <AuthField
      type="password"
      autoComplete="new-password"
      required
      maxLength={72}
      value={value}
      onBlur={() => setLeft(true)}
      error={left && value && value !== password ? "Passwords do not match" : ""}
      {...input}
    />
  );
}

export function PasswordRules({ password }) {
  return (
    <div className="mt-3 space-y-1.5 text-sm">
      <p style={{ color: "var(--muted)" }}>Password must contain:</p>
      {checkPassword(password).map(({ label, met }) => (
        <p key={label} style={{ color: met ? "#15803D" : "var(--muted)" }}>
          {met ? "✓" : "○"} {label}
        </p>
      ))}
    </div>
  );
}

export function AuthButton({ children, className = "mt-10", ...button }) {
  return (
    <button
      className={`w-full rounded-2xl py-4 font-medium text-white disabled:opacity-60 ${className}`}
      style={{ background: "var(--primary)", boxShadow: "var(--shadow-md)" }}
      {...button}
    >
      {children}
    </button>
  );
}
