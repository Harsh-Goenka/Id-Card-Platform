import { motion } from "framer-motion";
import {
  ArrowRight,
  FileSpreadsheet,
  ImageIcon,
  LayoutTemplate,
  Loader2,
  PlayCircle,
} from "lucide-react";

const INCLUDED = [
  { icon: FileSpreadsheet, label: "24 student records" },
  { icon: ImageIcon, label: "Matching photos" },
  { icon: LayoutTemplate, label: "Finished card design" },
];

export default function SampleProjectCard({
  onClick,
  loading,
}) {
  return (
    <motion.div
      initial={{
        opacity: 0,
        y: 20,
      }}
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: 0.5,
        delay: 0.1,
      }}
      whileHover={{
        y: -4,
      }}
      className="-mt-6 mb-12"
    >
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="group relative w-full overflow-hidden rounded-[30px] p-5 text-left sm:p-8 disabled:cursor-wait"
        style={{
          background:
            "linear-gradient(135deg, var(--primary), var(--primary-hover))",
          boxShadow: "var(--shadow-md)",
          color: "white",
        }}
      >
        <div
          className="absolute -right-16 -top-16 h-56 w-56 rounded-full"
          style={{
            background: "rgba(255,255,255,.06)",
          }}
        />
        <div
          className="absolute -bottom-20 right-40 h-40 w-40 rounded-full"
          style={{
            background: "rgba(198,185,167,.12)",
          }}
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4 sm:gap-6">
            <div
              className="hidden h-[72px] w-[72px] shrink-0 sm:flex items-center justify-center rounded-3xl"
              style={{
                background: "rgba(255,255,255,.12)",
              }}
            >
              <PlayCircle size={34} color="white" />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-2xl font-bold">
                  Live Demo
                </h2>
                <span
                  className="rounded-full px-3 py-1 text-xs font-semibold"
                  style={{
                    background: "var(--accent)",
                    color: "var(--heading)",
                  }}
                >
                  Ready to generate
                </span>
              </div>

              <p
                className="mt-2 max-w-xl"
                style={{
                  color: "rgba(255,255,255,.78)",
                }}
              >
                Open a sample project where the data, photos and card
                design are already connected. Just press Generate.
              </p>

              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                {INCLUDED.map(({ icon: Icon, label }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-2 text-sm"
                    style={{
                      color: "rgba(255,255,255,.85)",
                    }}
                  >
                    <Icon size={15} color="var(--accent)" />
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <span
            className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-2xl px-6 py-3 font-semibold transition-transform duration-300 group-hover:translate-x-1 lg:self-center"
            style={{
              background: "white",
              color: "var(--primary)",
            }}
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Opening...
              </>
            ) : (
              <>
                Open live demo
                <ArrowRight size={18} />
              </>
            )}
          </span>
        </div>
      </button>
    </motion.div>
  );
}
