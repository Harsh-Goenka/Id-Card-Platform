import { useAuth } from "../../context/AuthContext";
import { LogOut } from "lucide-react";
import { motion } from "framer-motion";

export default function DashboardHeader() {

  const { user, signOut } = useAuth();

  const hour = new Date().getHours();

  const greeting =
    hour < 12
      ? "Good Morning"
      : hour < 18
      ? "Good Afternoon"
      : "Good Evening";

  return (

    <header className="sticky top-0 z-40">

      <div className="mx-auto max-w-7xl px-6 pt-6">

        <motion.div

          initial={{
            opacity:0,
            y:-20,
          }}

          animate={{
            opacity:1,
            y:0,
          }}

          transition={{
            duration:.5,
          }}

          className="flex items-center justify-between gap-3 rounded-[28px] px-4 py-4 sm:px-8 sm:py-6"

          style={{

            background:"rgba(255,255,255,.70)",

            backdropFilter:"blur(22px)",

            WebkitBackdropFilter:"blur(22px)",

            border:"1px solid rgba(255,255,255,.55)",

            boxShadow:"var(--shadow-md)",

          }}

        >

          {/* LEFT */}

          <div className="flex min-w-0 items-center gap-3 sm:gap-5">

            <div

              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-bold sm:h-14 sm:w-14 sm:text-lg"

              style={{

                background:"var(--primary)",

                color:"white",

              }}

            >

              CE

            </div>

            <div>

              <p

                className="text-sm"

                style={{
                  color:"var(--muted)",
                }}

              >

                {greeting}

              </p>

              <h1

                className="truncate text-lg font-bold sm:text-2xl"

                style={{
                  color:"var(--heading)",
                }}

              >

                {user?.name} <span className="hidden text-lg sm:inline">👋</span>

              </h1>

            </div>

          </div>

          {/* RIGHT */}

          <button

            onClick={signOut}
            aria-label="Logout"

            className="flex shrink-0 items-center gap-2 rounded-full px-3 py-2.5 transition-all sm:gap-3 sm:px-6 sm:py-3 duration-300 hover:-translate-y-0.5"

            style={{

              background:"white",

              border:"1px solid var(--border)",

              color:"var(--heading)",

            }}

          >

            <LogOut size={18}/>

            <span className="hidden sm:inline">Logout</span>

          </button>

        </motion.div>

      </div>

    </header>

  );

}