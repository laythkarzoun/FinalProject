import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { FullScreenLoader } from "./LoadingSpinner";

export function PublicOnlyRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <FullScreenLoader message="Loading Student Task Manager..." />;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
