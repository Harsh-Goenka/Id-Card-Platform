
import ReactDOM from "react-dom/client";

import { Provider } from "react-redux";

import { store } from "./store/store";
import AppRoutes from "./routes/AppRoutes";

import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource-variable/bricolage-grotesque";
import "./index.css";
import {
  AuthProvider,
} from "./context/AuthContext";
import { Toaster } from "sonner";


import "./styles/global.css";

// Start waking the API server (it sleeps when idle) while the page loads.
fetch(`${import.meta.env.VITE_API_URL}/api/health`, { mode: "cors" }).catch(() => {});
ReactDOM.createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <AuthProvider>
      <AppRoutes />
      <Toaster
        position="top-right"
        richColors
        closeButton
      />
    </AuthProvider>
  </Provider>
);