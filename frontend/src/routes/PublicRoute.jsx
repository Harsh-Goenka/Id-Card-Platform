import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function PublicRoute({
  children,
}) {

  const {
    user,
    loading,
  } = useAuth();

  if (loading) {

    return <div>Loading...</div>;

  }

  // Guests from "Try live demo" can still sign in or create an account.
  if (user && !user.isDemo) {

    return (
      <Navigate
        to="/dashboard"
        replace
      />
    );

  }

  return children;

}