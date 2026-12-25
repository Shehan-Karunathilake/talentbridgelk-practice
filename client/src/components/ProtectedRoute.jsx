import { Fragment } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { landingForRole } from "../lib/sessionLifecycle";
import { PREVIEW_MODE } from "../lib/previewMode";
import PreviewNotice from "./PreviewNotice";

function ProtectedRoute({ children, roles }) {
  const { user, role, loading, profileStatus } = useAuth();
  const { pathname } = useLocation();
  if (PREVIEW_MODE) return <PreviewNotice />;
  if (loading) return <p className="p-8 text-muted" role="status">Loading account...</p>;
  if (!user || profileStatus !== "ready" || !role) {
    return <Navigate to="/login" state={{ from: pathname }} replace />;
  }
  if (roles && !roles.includes(role)) return <Navigate to={landingForRole(role)} replace />;
  return <Fragment key={`${user.id}:${role}`}>{children}</Fragment>;
}

export default ProtectedRoute;
