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

  const login = (userData) => {
    setUser(userData);
  };

  /** Forgets the session in this browser, when the server has ended it. */
  const forgetSession = useCallback(() => {
    localStorage.removeItem("accessToken");
    setUser(null);
  }, []);

  const signOut = async () => {
    try {
      await logout();
    } finally {
      forgetSession();
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, waking, login, signOut, forgetSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
