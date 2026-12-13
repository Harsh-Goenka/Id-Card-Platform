import { Laptop, Server } from "lucide-react";

const PLACES = [
  {
    icon: Laptop,
    title: "Stays on your computer",
    items: ["The spreadsheet", "Every photo", "Your card backgrounds", "The finished cards and PDF"],
  },
  {
    icon: Server,
    title: "Saved to your account",
    items: ["The card layout: where each box sits", "Card size and print settings", "Project names"],
  },
];

export default function PrivacySection() {
  return (
    <section
      id="privacy"
      className="scroll-mt-16 py-24 lg:py-32"
      style={{ background: "var(--ink)", color: "#E7E4DD" }}
      aria-labelledby="privacy-title"
    >
      <div className="page grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
        <div>
          <h2 id="privacy-title" className="h2" style={{ color: "#FFFFFF" }}>
            Student records never leave the room
          </h2>
          <p className="mt-5 max-w-[34rem] text-lg leading-relaxed" style={{ color: "#C9C5BC" }}>
            Cards are made in your browser. Names, photos and ID numbers are read from your files on your own
            computer and are never uploaded, so there&apos;s nothing about your students on our servers to leak.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {PLACES.map((place) => (
            <div
              key={place.title}
              className="rounded-2xl p-6"
              style={{ border: "1px solid rgba(255,255,255,0.12)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }}
            >
              <place.icon size={22} color="#C6B9A7" aria-hidden="true" />
              <h3 className="mt-4 text-lg" style={{ color: "#FFFFFF" }}>
                {place.title}
              </h3>
              <ul className="mt-4">
                {place.items.map((item) => (
                  <li
                    key={item}
                    className="py-2.5 text-[0.9375rem]"
                    style={{ borderTop: "1px solid rgba(255,255,255,0.1)", color: "#D8D4CB" }}
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
