import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { AuthError, AuthField, ConfirmPassword, PasswordRules } from "../components/auth/AuthParts";
import DashboardHeader from "../components/dashboard/DashboardHeader";
import { useAuth } from "../context/AuthContext";
import { deleteProjectFiles } from "../lib/storage/localProjectStore";
import {
  changePassword,
  deleteAccount,
  forgotPassword,
  logoutAll,
  renameAccount,
} from "../services/auth.service";
import { getProjects } from "../services/project.service";
import { errorMessage } from "../utils/errorMessage";
import { checkPassword } from "../utils/passwordRules";

const DANGER = { background: "#991B1B", color: "#fff" };

/** Runs one request at a time and keeps its error next to the form. */
function useRequest() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (request) => {
    setBusy(true);
    setError("");

    try {
      await request();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, setError, run };
}

function Section({ title, text, children }) {
  return (
    <section
      className="mt-6 rounded-[24px] p-5 sm:p-8"
      style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
    >
      <h2 className="text-xl font-semibold" style={{ color: "var(--heading)" }}>
        {title}
      </h2>
      <p className="mt-2 leading-7" style={{ color: "var(--muted)" }}>
        {text}
      </p>
      {children}
    </section>
  );
}

function NameSection() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user.name);
  const { busy, error, run } = useRequest();

  const save = (event) => {
    event.preventDefault();
    run(async () => {
      const { data } = await renameAccount(name);
      updateUser(data);
      setName(data.name);
      toast.success("Name saved");
    });
  };

  return (
    <Section title="Your details" text={`You log in as ${user.email}.`}>
      <form onSubmit={save}>
        <AuthError>{error}</AuthError>
        <AuthField
          label="Full Name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={50}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className="btn btn-primary mt-5 disabled:opacity-60" disabled={busy || name.trim() === user.name}>
          {busy ? "Saving..." : "Save name"}
        </button>
      </form>
    </Section>
  );
}

const EMPTY = { current: "", next: "", again: "" };

function PasswordSection() {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  // A new key empties the fields' own state, such as "left the field".
  const [round, setRound] = useState(0);
  const [sent, setSent] = useState(false);
  const { busy, error, setError, run } = useRequest();
  const change = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  if (!user.hasPassword) {
    return (
      <Section
        title="Password"
        text="You log in with Google, so this account has no password. To add one, open the link we email you. Using it logs you out on every device."
      >
        <AuthError>{error}</AuthError>
        {sent ? (
          <p role="status" className="mt-5 font-medium" style={{ color: "var(--primary)" }}>
            Check your inbox for the link. It works for 1 hour.
          </p>
        ) : (
          <button
            type="button"
            className="btn btn-outline mt-5 disabled:opacity-60"
            disabled={busy}
            onClick={() => run(async () => {
              await forgotPassword(user.email);
              setSent(true);
            })}
          >
            {busy ? "Sending..." : "Email me a link"}
          </button>
        )}
      </Section>
    );
  }

  const save = (event) => {
    event.preventDefault();

    if (!checkPassword(form.next).every((rule) => rule.met)) {
      setError("Please meet all password requirements");
      return;
    }

    if (form.next !== form.again) {
      setError("Passwords do not match");
      return;
    }

    run(async () => {
      await changePassword(form.current, form.next);
      setForm(EMPTY);
      setRound(round + 1);
      toast.success("Password changed. Your other devices were logged out.");
    });
  };

  return (
    <Section title="Password" text="Changing it logs out your other devices. You stay logged in here.">
      <form key={round} onSubmit={save}>
        <AuthError>{error}</AuthError>
        <AuthField
          label="Current Password"
          type="password"
          autoComplete="current-password"
          required
          value={form.current}
          onChange={change("current")}
        />
        <AuthField
          label="New Password"
          type="password"
          autoComplete="new-password"
          required
          maxLength={72}
          value={form.next}
          onChange={change("next")}
        />
        {form.next && <PasswordRules password={form.next} />}
        <ConfirmPassword label="Confirm New Password" password={form.next} value={form.again} onChange={change("again")} />
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <button type="submit" className="btn btn-primary disabled:opacity-60" disabled={busy}>
            {busy ? "Saving..." : "Change password"}
          </button>
          <Link
            to="/forgot-password"
            state={{ email: user.email }}
            className="py-2 text-sm font-semibold"
            style={{ color: "var(--primary)" }}
          >
            Forgot your password?
          </Link>
        </div>
      </form>
    </Section>
  );
}

function DevicesSection() {
  const { signOut } = useAuth();
  const { busy, error, run } = useRequest();

  return (
    <Section title="Devices" text="Lost a phone, or used a shared computer? Log out everywhere at once, including here.">
      <AuthError>{error}</AuthError>
      <button type="button" className="btn btn-outline mt-5 disabled:opacity-60" disabled={busy} onClick={() => run(() => signOut(logoutAll))}>
        {busy ? "Logging out..." : "Log out of all devices"}
      </button>
    </Section>
  );
}

function DeleteSection() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const { busy, error, setError, run } = useRequest();

  const close = () => {
    setOpen(false);
    setConfirmation("");
    setError("");
  };

  const remove = (event) => {
    event.preventDefault();
    run(async () => {
      // Listed first: afterwards nobody can ask which files were theirs.
      const { data: projects } = await getProjects();
      await signOut(() => deleteAccount(confirmation));
      toast.success("Your account was deleted.");
      await Promise.allSettled(projects.map((project) => deleteProjectFiles(project._id)));
    });
  };

  return (
    <Section
      title="Delete account"
      text="Deletes your account, all your projects and card designs, and their files on this device. This can't be undone."
    >
      {open ? (
        <form onSubmit={remove}>
          <AuthError>{error}</AuthError>
          <AuthField
            key={user.hasPassword ? "password" : "email"}
            label={user.hasPassword ? "Enter your password to confirm" : `Type ${user.email} to confirm`}
            type={user.hasPassword ? "password" : "email"}
            autoComplete={user.hasPassword ? "current-password" : "off"}
            required
            autoFocus
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="submit" className="btn disabled:opacity-60" style={DANGER} disabled={busy}>
              {busy ? "Deleting..." : "Delete my account"}
            </button>
            <button type="button" className="btn btn-outline" onClick={close} disabled={busy}>
              Keep my account
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn btn-outline mt-5" style={{ color: "#991B1B" }} onClick={() => setOpen(true)}>
          Delete account...
        </button>
      )}
    </Section>
  );
}

export default function AccountPage() {
  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <DashboardHeader />
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-8 sm:px-6">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 py-2 text-sm font-medium"
          style={{ color: "var(--primary)" }}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to projects
        </Link>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl" style={{ color: "var(--heading)" }}>
          Account
        </h1>
        <NameSection />
        <PasswordSection />
        <DevicesSection />
        <DeleteSection />
      </main>
    </div>
  );
}
