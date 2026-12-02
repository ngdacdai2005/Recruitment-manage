import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { appConfig } from '../../config/app.config';

interface RoleGuardProps {
  children: React.ReactElement;
  allowedRoles?: UserRole[];
  allowedPortalType?: 'ADMIN' | 'CANDIDATE';
  redirectPath?: string;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  children,
  allowedRoles,
  allowedPortalType,
  redirectPath = appConfig.routes.public.home,
}) => {
  const { currentRole, portalType, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return null;
  }

  if (allowedPortalType) {
    if (portalType !== allowedPortalType) {
      if (portalType === 'CANDIDATE') {
        return <Navigate to={appConfig.routes.candidate.dashboard} replace />;
      }
      return <Navigate to={redirectPath} state={{ from: location }} replace />;
    }
    return children;
  }

  if (allowedRoles && (!currentRole || !allowedRoles.includes(currentRole))) {
    if (currentRole === 'ROLE_CANDIDATE') {
      return <Navigate to={appConfig.routes.candidate.dashboard} replace />;
    }
    return <Navigate to={redirectPath} state={{ from: location }} replace />;
  }

  return children;
};

export default RoleGuard;
