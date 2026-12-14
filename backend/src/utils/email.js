import env from "../config/env.js";

const escapeHtml = (value) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** One plain layout for every email. Never put user-typed text in here. */
const layout = ({ heading, body, action, link, footer }) => `<!doctype html>
<html lang="en"><body style="margin:0;background:#f4f5f2;padding:32px 16px;font-family:Arial,sans-serif;color:#1f2420">
<table role="presentation" width="100%" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px"><tr><td style="padding:32px">
<p style="margin:0 0 24px;font-weight:bold;color:#4a5446">Card Engine</p>
<h1 style="margin:0 0 12px;font-size:24px">${heading}</h1>
<p style="margin:0 0 24px;line-height:1.6">${body}</p>
<a href="${escapeHtml(link)}" style="display:inline-block;background:#4a5446;color:#ffffff;text-decoration:none;padding:14px 22px;border-radius:8px;font-weight:bold">${action}</a>
<p style="margin:24px 0 0;line-height:1.6;font-size:14px;color:#5c625a">${footer}</p>
<p style="margin:16px 0 0;line-height:1.6;font-size:13px;color:#5c625a;word-break:break-all">If the button doesn't work, open this link: ${escapeHtml(link)}</p>
</td></tr></table></body></html>`;

/**
 * Sends through Resend's HTTPS API, because many hosts block mail ports.
 * Without a key (development only) the link is printed in the terminal.
 */
const sendEmail = async ({ to, subject, ...content }) => {
  if (!env.RESEND_API_KEY) {
    console.log(`\n[email not sent: RESEND_API_KEY is not set]\n${subject}\n${content.link}\n`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [to],
      subject,
      html: layout(content),
      text: `${content.heading}\n\n${content.body}\n\n${content.action}: ${content.link}\n\n${content.footer}`,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Email provider answered ${response.status}`);
  }
};

// The token goes after "#", which browsers never send to a server or to
// other sites, so it can't end up in access logs.
const pageLink = (page, token) => `${env.APP_URL}/${page}${token ? `#token=${token}` : ""}`;

export const sendVerificationEmail = (to, token) =>
  sendEmail({
    to,
    subject: "Confirm your email for Card Engine",
    heading: "Confirm your email",
    body: "Someone used this address to create a Card Engine account. If it was you, confirm it to start using the account.",
    action: "Confirm my email",
    link: pageLink("verify-email", token),
    footer: "The link works once, for 24 hours. If you didn't sign up, don't confirm: ignore this email and the account stays locked.",
  });

export const sendPasswordResetEmail = (to, token) =>
  sendEmail({
    to,
    subject: "Reset your Card Engine password",
    heading: "Choose a new password",
    body: "We got a request to reset the password for your Card Engine account. Setting a new one signs you out on every device.",
    action: "Choose a new password",
    link: pageLink("reset-password", token),
    footer: "The link works once, for 1 hour. If you didn't ask for this, ignore this email. Your password stays the same.",
  });

export const sendPasswordChangedEmail = (to) =>
  sendEmail({
    to,
    subject: "Your Card Engine password was changed",
    heading: "Your password was changed",
    body: "The password for your Card Engine account was just changed, and every device was signed out. If that was you, there is nothing to do.",
    action: "It wasn't me",
    link: pageLink("forgot-password"),
    footer: "If it wasn't you, use the button to set a new password straight away, and change your email password too: the change was made from a link in your inbox.",
  });
