import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { MEMBER_ROLE_CODES, type RoleCode } from "../types";

export const ProtectedRoute: React.FC<{ allowedRoles?: RoleCode[] }> = ({ allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin h-8 w-8 rounded-full border-4 border-brand-600 border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role_code)) {
    const fallback = MEMBER_ROLE_CODES.includes(user.role_code) ? "/candidate/dashboard" : "/app/dashboard";
    return <Navigate to={fallback} replace />;
  }

  return <Outlet />;
};
