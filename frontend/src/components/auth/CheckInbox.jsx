import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { CircleCheck } from "lucide-react";
import useLinkUsed from "../../hooks/useLinkUsed";
import { errorMessage } from "../../utils/errorMessage";
import { AuthButton, AuthHeading } from "./AuthParts";

const WAIT_SECONDS = 60;
// Long enough to read "Email confirmed" before moving on.
const READ_MS = 1600;

/**
 * "We sent you a link", with a way to ask for another one. The API ignores
 * requests within a minute of the last, so the button waits that long too.
 * Notices when the link is used, on any device, and then calls `onUsed`.
 * `onBack` shows the form again; `loginEmail` adds a link to the log-in page.
 */
export default function CheckInbox({
  title,
  children,
  onResend,
  justSent = true,
  watch,
  usedTitle,
  usedText,
  onUsed,
  onBack,
  backLabel = "Wrong email? Change it",
  loginEmail,
}) {
  const { search } = useLocation();
  const used = useLinkUsed(watch);
  const latestOnUsed = useRef(onUsed);
  const [wait, setWait] = useState(justSent ? WAIT_SECONDS : 0);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    latestOnUsed.current = onUsed;
  }, [onUsed]);

  useEffect(() => {
    if (!used) return;
    const timer = setTimeout(() => latestOnUsed.current(), READ_MS);
    return () => clearTimeout(timer);
  }, [used]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const resend = async () => {
    setSending(true);

    try {
      const response = await onResend();
      toast.success(response.message);
      setWait(WAIT_SECONDS);
    } catch (error) {
      toast.error(errorMessage(error, "Couldn't send the email. Please try again."));
    } finally {
      setSending(false);
    }
  };

  if (used) {
    return (
      <div role="status">
        <CircleCheck size={48} strokeWidth={1.5} className="mb-6" style={{ color: "var(--primary)" }} aria-hidden="true" />
        <AuthHeading title={usedTitle}>{usedText}</AuthHeading>
      </div>
    );
  }

  return (
    <div>
      <AuthHeading title={title}>{children}</AuthHeading>
      <p className="mt-4 leading-8" style={{ color: "var(--muted)" }}>
        You can open it on any device, and this page will continue by itself. Nothing there after a minute or two?
        Look in your spam folder.
      </p>
      <AuthButton type="button" onClick={resend} disabled={sending || wait > 0}>
        {sending ? "Sending..." : wait > 0 ? `Send again in ${wait}s` : "Send a new link"}
      </AuthButton>
      <div className="mt-6 flex flex-wrap justify-center gap-x-8 font-semibold" style={{ color: "var(--primary)" }}>
        <button type="button" onClick={onBack} className="py-2">
          {backLabel}
        </button>
        {loginEmail && (
          <Link to={{ pathname: "/login", search }} state={{ email: loginEmail }} className="py-2">
            Back to log in
          </Link>
        )}
      </div>
    </div>
  );
}
