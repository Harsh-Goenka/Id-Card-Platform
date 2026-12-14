import { Navigate, useLocation } from "react-router-dom";
import SessionLoader from "../components/common/SessionLoader";
import { useAuth } from "../context/AuthContext";
import { nextPage } from "../utils/nextPage";

/** Log-in and sign-up. Once someone is signed in, this sends them onwards. */
export default function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  const { search } = useLocation();

  if (loading) {
    return <SessionLoader />;
  }

  if (user) {
    return <Navigate to={nextPage(search)} replace />;
  }

  return children;
}
