import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

function ProtectedRoute({ children, roles }) {
  const { user, role, loading } = useAuth();
  if (loading || (user && !role)) return <p className="p-8">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(role)) return <Navigate to="/" replace />;
  return children;
}

export default ProtectedRoute;