import { UserRole } from '../types';

export type PermissionAction = 'VIEW' | 'CREATE' | 'EDIT' | 'DELETE' | 'EXPORT' | 'EVALUATE';
export type DomainResource =
  | 'JOBS'
  | 'APPLICATIONS'
  | 'CANDIDATES'
  | 'INTERVIEWS'
  | 'EMPLOYEES'
  | 'DEPARTMENTS'
  | 'USERS';

/**
 * Fallback ma trận tĩnh khi chưa có danh sách permissions từ Backend.
 * Khi hệ thống online, mọi kiểm tra quyền ưu tiên đọc từ `permissions[]` động của user.
 */
export const RBAC_MATRIX: Record<string, Partial<Record<DomainResource, PermissionAction[]>>> = {
  ROLE_ADMIN: {
    JOBS: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EXPORT'],
    APPLICATIONS: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EXPORT'],
    CANDIDATES: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EXPORT'],
    INTERVIEWS: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EVALUATE', 'EXPORT'],
    EMPLOYEES: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EXPORT'],
    DEPARTMENTS: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EXPORT'],
    USERS: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EXPORT'],
  },
  ROLE_HR: {
    JOBS: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EXPORT'],
    APPLICATIONS: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EXPORT'],
    CANDIDATES: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EXPORT'],
    INTERVIEWS: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EVALUATE', 'EXPORT'],
    EMPLOYEES: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'EXPORT'],
    DEPARTMENTS: ['VIEW', 'CREATE', 'EDIT', 'EXPORT'],
    USERS: ['VIEW'],
  },
  ROLE_LEADER: {
    JOBS: ['VIEW'],
    APPLICATIONS: ['VIEW', 'EDIT'],
    CANDIDATES: ['VIEW'],
    INTERVIEWS: ['VIEW', 'EVALUATE'],
    EMPLOYEES: ['VIEW'],
    DEPARTMENTS: ['VIEW'],
  },
  ROLE_CANDIDATE: {
    JOBS: ['VIEW'],
    APPLICATIONS: ['VIEW', 'CREATE'],
  },
};

export const hasPermission = (
  role: UserRole | null | undefined,
  resource: DomainResource,
  action: PermissionAction = 'VIEW'
): boolean => {
  if (!role) return false;
  const permissions = RBAC_MATRIX[role]?.[resource];
  return Boolean(permissions && permissions.includes(action));
};

export const hasPermissionCode = (
  userPermissions: string[] | null | undefined,
  required: string | string[]
): boolean => {
  if (!userPermissions || userPermissions.length === 0) return false;
  const list = Array.isArray(required) ? required : [required];
  return list.every((code) => userPermissions.includes(code));
};
