import { Navigate } from "react-router-dom";
import SessionLoader from "../components/common/SessionLoader";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({
  children,
}) {

  const {
    user,
    loading,
  } = useAuth();

  if (loading) {

    return <SessionLoader />;

  }

  if (!user) {

    return (
      <Navigate
        to="/"
        replace
      />
    );

  }

  return children;

}