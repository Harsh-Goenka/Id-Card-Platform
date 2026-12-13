import { Navigate } from "react-router-dom";
import SessionLoader from "../components/common/SessionLoader";
import { useAuth } from "../context/AuthContext";

export default function PublicRoute({
  children,
}) {

  const {
    user,
    loading,
  } = useAuth();

  if (loading) {

    return <SessionLoader />;

  }

  if (user) {

    return (
      <Navigate
        to="/dashboard"
        replace
      />
    );

  }

  return children;

}