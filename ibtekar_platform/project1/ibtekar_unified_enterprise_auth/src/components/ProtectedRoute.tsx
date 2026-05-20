import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface ProtectedRouteProps {
  children: ReactNode;
  roles?: Array<"researcher" | "investor" | "innovator" | "admin">;
  feature?: string;
}

const ProtectedRoute = ({ children, roles, feature }: ProtectedRouteProps) => {
  const { user, roles: userRoles, loading, hasFeature } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-16 text-center text-muted-foreground">
        جاري التحقق من الجلسة...
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/auth"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }

  if (roles?.length) {
    const uniqueRoles = Array.from(new Set(userRoles.map((role) => role.role)));
    const hasRequiredRole = uniqueRoles.some((role) => roles.includes(role));
    if (!hasRequiredRole) {
      return <Navigate to="/dashboard" replace state={{ deniedFrom: location.pathname }} />;
    }
  }

  if (feature && !hasFeature(feature, false)) {
    return <Navigate to="/dashboard" replace state={{ featureDenied: feature, deniedFrom: location.pathname }} />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
