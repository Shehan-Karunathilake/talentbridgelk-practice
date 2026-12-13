import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

function ProtectedRoute({ children, roles }) {
  const { user, role, loading, profileStatus } = useAuth();
  if (loading) return <p className="p-8 text-muted">Loading account...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (profileStatus !== "ready" || !role) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(role)) return <Navigate to="/" replace />;
  return children;
}

export default ProtectedRoute;
