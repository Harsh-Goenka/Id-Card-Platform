import axios from "axios";
import { loginPath } from "../utils/nextPage";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL + "/api",
  withCredentials: true,
  timeout: 90_000, // the free server can take up to a minute to wake
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Pages that work without signing in: an ended session never leaves them.
const PUBLIC_PAGES = ["/", "/login", "/register", "/privacy", "/verify-email", "/forgot-password", "/reset-password"];

// One refresh at a time: requests that fail together wait for the same one.
let refreshing = null;

const refreshAccessToken = () => {
  if (!refreshing) {
    refreshing = api
      .post("/auth/refresh", null, { _skipRefresh: true })
      .then((response) => {
        const { accessToken } = response.data.data;
        localStorage.setItem("accessToken", accessToken);
        return accessToken;
      })
      .finally(() => {
        refreshing = null;
      });
  }

  return refreshing;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    const canRefresh =
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original._skipRefresh &&
      !original.url?.includes("/auth/login") &&
      !original.url?.includes("/auth/google");

    if (!canRefresh) {
      return Promise.reject(error);
    }

    original._retry = true;
    const usedToken = localStorage.getItem("accessToken");

    try {
      const accessToken = await refreshAccessToken();
      original.headers.Authorization = `Bearer ${accessToken}`;
      return api(original);
    } catch (refreshError) {
      // Only a rejected refresh token means the session is over; a network
      // problem leaves the user signed in.
      if (refreshError.response?.status === 401) {
        const newerToken = localStorage.getItem("accessToken");

        // Another tab logged in meanwhile: use its session, don't delete it.
        if (newerToken && newerToken !== usedToken) {
          return api(original);
        }

        localStorage.removeItem("accessToken");

        if (!PUBLIC_PAGES.includes(window.location.pathname)) {
          window.location.assign(loginPath(window.location.pathname));
        }
      }

      return Promise.reject(refreshError);
    }
  }
);

export default api;
