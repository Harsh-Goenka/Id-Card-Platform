import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { AuthButton, AuthHeading } from "./AuthParts";

const WAIT_SECONDS = 60;

/**
 * "We sent you a link", with a way to ask for another one. The API ignores
 * requests within a minute of the last, so the button waits that long too.
 */
export default function CheckInbox({ title, children, onResend, justSent = true }) {
  const [wait, setWait] = useState(justSent ? WAIT_SECONDS : 0);
  const [sending, setSending] = useState(false);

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
      toast.error(error.response?.data?.message || "Couldn't send the email. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <AuthHeading title={title}>{children}</AuthHeading>
      <p className="mt-4 leading-8" style={{ color: "var(--muted)" }}>
        Nothing there after a minute or two? Look in your spam folder.
      </p>
      <AuthButton type="button" onClick={resend} disabled={sending || wait > 0}>
        {sending ? "Sending..." : wait > 0 ? `Send again in ${wait}s` : "Send a new link"}
      </AuthButton>
      <p className="mt-8 text-center">
        <Link to="/login" className="font-semibold" style={{ color: "var(--primary)" }}>
          Back to log in
        </Link>
      </p>
    </div>
  );
}
