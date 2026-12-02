import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { Forbidden403 } from './Forbidden403';

interface ProtectedRouteProps {
  children: React.ReactElement;
  allowedRoles?: UserRole[];
  allowedPortalType?: 'ADMIN' | 'CANDIDATE';
  requiredPermissions?: string[];
  matchAnyPermission?: boolean;
  moduleName?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
  allowedPortalType,
  requiredPermissions,
  matchAnyPermission = false,
  moduleName,
}) => {
  const { currentUser, currentRole, permissions, portalType, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 space-y-3">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
        <p className="text-xs text-slate-500 font-medium">Đang xác thực phiên làm việc...</p>
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // Kiểm tra Portal Type (ADMIN vs CANDIDATE)
  if (allowedPortalType && portalType !== allowedPortalType) {
    return <Forbidden403 requiredPermissions={requiredPermissions} moduleName={moduleName} />;
  }

  // Kiểm tra danh sách quyền động (ưu tiên phân quyền mềm)
  if (requiredPermissions && requiredPermissions.length > 0) {
    const allowed = matchAnyPermission
      ? requiredPermissions.some((p) => permissions.includes(p))
      : requiredPermissions.every((p) => permissions.includes(p));
    if (!allowed) {
      return <Forbidden403 requiredPermissions={requiredPermissions} moduleName={moduleName} />;
    }
    return children;
  }

  // Fallback nếu route chỉ truyền allowedRoles và không truyền allowedPortalType
  if (allowedRoles && allowedRoles.length > 0 && !allowedPortalType) {
    if (!currentRole || !allowedRoles.includes(currentRole)) {
      return <Forbidden403 requiredRoles={allowedRoles} moduleName={moduleName} />;
    }
  }

  return children;
};

export default ProtectedRoute;
