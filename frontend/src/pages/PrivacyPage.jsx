import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const SECTIONS = [
  {
    title: "What we collect",
    body: [
      "Account details: your name and email address. If you sign in with Google, we also receive your Google account ID and profile picture. We never see your Google password.",
      "Project files you upload: spreadsheets, photos and card templates, along with the card layouts you design.",
      "Basic technical logs (such as request times and errors) needed to keep the service running.",
    ],
  },
  {
    title: "How we use it",
    body: [
      "Only to provide Card Engine: signing you in, storing your projects and generating your ID cards.",
      "We do not sell your data, show ads, or share it with third parties, except the hosting providers that run the service.",
    ],
  },
  {
    title: "How long we keep it",
    body: [
      "Uploaded spreadsheets and photos are cleared from our servers when you log out. Generated cards are deleted right after your download finishes.",
      "Guest accounts created with “Try Live Demo” are deleted automatically, along with their files, after 24 hours.",
      "You can delete any project at any time from your dashboard.",
    ],
  },
  {
    title: "Your choices",
    body: [
      "You can ask for your account and all associated data to be deleted at any time by opening an issue on the project's GitHub repository.",
      "If you signed in with Google, you can also remove Card Engine's access from your Google Account settings.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen px-6 py-16">
      <main
        className="mx-auto max-w-3xl rounded-[32px] p-10 md:p-14"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-md)",
        }}
      >
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium"
          style={{ color: "var(--primary)" }}
        >
          <ArrowLeft size={16} />
          Back to Card Engine
        </Link>

        <h1
          className="mt-8 text-4xl font-bold"
          style={{ color: "var(--heading)" }}
        >
          Privacy Policy
        </h1>

        <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>
          Last updated: 13 December 2026
        </p>

        <p className="mt-8 leading-8" style={{ color: "var(--text)" }}>
          Card Engine is a personal portfolio project for designing and
          generating ID cards in bulk. This page explains what information it
          handles and why.
        </p>

        {SECTIONS.map((section) => (
          <section key={section.title} className="mt-10">
            <h2
              className="text-xl font-semibold"
              style={{ color: "var(--heading)" }}
            >
              {section.title}
            </h2>
            <ul className="mt-4 space-y-3">
              {section.body.map((item) => (
                <li
                  key={item}
                  className="flex gap-3 leading-7"
                  style={{ color: "var(--text)" }}
                >
                  <span
                    className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: "var(--accent)" }}
                  />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <p className="mt-12 text-sm leading-7" style={{ color: "var(--muted)" }}>
          Questions? Open an issue at{" "}
          <a
            href="https://github.com/Harsh-Goenka/Id-Card-Platform/issues"
            target="_blank"
            rel="noreferrer"
            className="font-medium underline underline-offset-4"
            style={{ color: "var(--primary)" }}
          >
            github.com/Harsh-Goenka/Id-Card-Platform
          </a>
          .
        </p>
      </main>
    </div>
  );
}
