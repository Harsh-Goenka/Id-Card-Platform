/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  getMe,
  logout,
} from "../services/auth.service";

const AuthContext = createContext();

const MAX_ATTEMPTS = 6;
const RETRY_DELAY_MS = 3000;

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // True while the server is slow to answer (it sleeps when idle on the free plan).
  const [waking, setWaking] = useState(false);
  // True after pressing "Log out", as opposed to a session that ran out.
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      if (!localStorage.getItem("accessToken")) {
        setLoading(false);
        return;
      }

      const slowTimer = setTimeout(() => setWaking(true), 2500);

      // Only a definite "not signed in" (401) ends the session. Network
      // errors and a waking server are retried, so they never log anyone out.
      try {
        for (let attempt = 1; ; attempt += 1) {
          try {
            const response = await getMe();

            if (!cancelled) {
              setUser(response.data);
            }

            return;
          } catch (error) {
            const unauthorized = error.response?.status === 401;

            if (unauthorized || attempt >= MAX_ATTEMPTS) {
              if (unauthorized) {
                localStorage.removeItem("accessToken");
              }

              if (!cancelled) {
                setUser(null);
              }

              return;
            }

            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
          }
        }
      } finally {
        clearTimeout(slowTimer);

        if (!cancelled) {
          setWaking(false);
          setLoading(false);
        }
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, []);

  /** Asks the server who is signed in, and says whether anyone is. */
  const checkSession = useCallback(async () => {
    let current = null;

    if (localStorage.getItem("accessToken")) {
      try {
        const { data } = await getMe();
        // Another tab may have logged out while this was on its way.
        current = localStorage.getItem("accessToken") ? data : null;
      } catch {
        // Signed out, or the server can't be reached.
      }
    }

    setUser(current);
    return Boolean(current);
  }, []);

  // Tabs share the stored token: logging in or out in one changes them all.
  useEffect(() => {
    const followOtherTabs = (event) => {
      if (event.key !== null && event.key !== "accessToken") return;

      if (!localStorage.getItem("accessToken")) {
        setUser(null);
      } else if (!user || !event.oldValue) {
        checkSession();
      }
    };

    window.addEventListener("storage", followOtherTabs);
    return () => window.removeEventListener("storage", followOtherTabs);
  }, [user, checkSession]);

  const login = (userData) => {
    setSignedOut(false);
    setUser(userData);
  };

  /** Forgets the session in this browser, when the server has ended it. */
  const forgetSession = useCallback(() => {
    localStorage.removeItem("accessToken");
    setUser(null);
  }, []);

  /**
   * Throws when the server can't be reached. Only the server can end the
   * session, so pretending would leave it open on a shared computer.
   * `end` is the request that ends it: this device, every device, or the account.
   */
  const signOut = async (end = logout) => {
    try {
      await end();
    } catch (error) {
      // 401: it had already ended.
      if (error.response?.status !== 401) throw error;
    }

    setSignedOut(true);
    forgetSession();
  };

  return (
    <AuthContext.Provider value={{ user, loading, waking, signedOut, login, updateUser: setUser, signOut, forgetSession, checkSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
