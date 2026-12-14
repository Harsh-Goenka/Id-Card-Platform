import { Navigate, useLocation } from "react-router-dom";
import SessionLoader from "../components/common/SessionLoader";
import { useAuth } from "../context/AuthContext";
import { loginPath } from "../utils/nextPage";

export default function ProtectedRoute({ children }) {
  const { user, loading, signedOut } = useAuth();
  const { pathname } = useLocation();

  if (loading) {
    return <SessionLoader />;
  }

  if (!user) {
    // Logging out ends on the home page. Anyone else came for this page, so
    // logging in brings them back to it.
    return <Navigate to={signedOut ? "/" : loginPath(pathname)} replace />;
  }

  return children;
}
