import { request } from './client';
import { PermissionItem, PermissionModuleItem, RoleGroup } from '../types';

export interface RoleGroupPayload {
  code: string;
  displayName: string;
  portalType: 'ADMIN' | 'CANDIDATE';
  description?: string;
}

export interface PermissionPayload {
  moduleId: number;
  code: string;
  nameVi: string;
  nameEn: string;
  description?: string;
}

export interface PermissionModulePayload {
  code: string;
  nameVi: string;
  nameEn: string;
  color?: string;
  sortOrder?: number;
}

export interface SyncPermissionsResult {
  modulesAdded: number;
  permissionsAdded: number;
  totalModules: number;
  totalPermissions: number;
}

export const roleGroupApi = {
  // Role Groups (Cột trái + Tab 1)
  getAllRoleGroups: async (): Promise<RoleGroup[]> => {
    return request<RoleGroup[]>('/admin/role-groups');
  },

  createRoleGroup: async (payload: RoleGroupPayload): Promise<RoleGroup> => {
    return request<RoleGroup>('/admin/role-groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateRoleGroup: async (id: number, payload: RoleGroupPayload): Promise<RoleGroup> => {
    return request<RoleGroup>(`/admin/role-groups/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteRoleGroup: async (id: number): Promise<void> => {
    return request<void>(`/admin/role-groups/${id}`, {
      method: 'DELETE',
    });
  },

  updateRolePermissions: async (id: number, permissionIds: number[]): Promise<RoleGroup> => {
    return request<RoleGroup>(`/admin/role-groups/${id}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permissionIds }),
    });
  },

  // Permissions (Tab 2)
  getAllPermissions: async (): Promise<PermissionItem[]> => {
    return request<PermissionItem[]>('/admin/permissions');
  },

  createPermission: async (payload: PermissionPayload): Promise<PermissionItem> => {
    return request<PermissionItem>('/admin/permissions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updatePermission: async (id: number, payload: PermissionPayload): Promise<PermissionItem> => {
    return request<PermissionItem>(`/admin/permissions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deletePermission: async (id: number): Promise<void> => {
    return request<void>(`/admin/permissions/${id}`, {
      method: 'DELETE',
    });
  },

  syncPermissions: async (): Promise<SyncPermissionsResult> => {
    return request<SyncPermissionsResult>('/admin/permissions/sync', {
      method: 'POST',
    });
  },

  // Permission Modules (Tab 3)
  getAllModules: async (): Promise<PermissionModuleItem[]> => {
    return request<PermissionModuleItem[]>('/admin/permission-modules');
  },

  createModule: async (payload: PermissionModulePayload): Promise<PermissionModuleItem> => {
    return request<PermissionModuleItem>('/admin/permission-modules', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateModule: async (id: number, payload: PermissionModulePayload): Promise<PermissionModuleItem> => {
    return request<PermissionModuleItem>(`/admin/permission-modules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteModule: async (id: number): Promise<void> => {
    return request<void>(`/admin/permission-modules/${id}`, {
      method: 'DELETE',
    });
  },
};
