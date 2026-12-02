import React from 'react';
import { RouteObject } from 'react-router-dom';
import { AdminLayout } from '../layouts/AdminLayout';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { JobsPage } from '../features/jobs/JobsPage';
import { JobDetailPage } from '../features/jobs/JobDetailPage';
import { CandidatesPage } from '../features/candidates/CandidatesPage';
import { CandidateDetailPage } from '../features/candidates/CandidateDetailPage';
import { InterviewsPage } from '../features/interviews/InterviewsPage';
import { InterviewDetailPage } from '../features/interviews/InterviewDetailPage';
import { LeaderSlotsPage } from '../features/interviews/LeaderSlotsPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { NotificationsPage } from '../features/notifications/NotificationsPage';
import { EmployeesPage } from '../features/employees/EmployeesPage';
import { EmployeeDetailPage } from '../features/employees/EmployeeDetailPage';
import { DepartmentsPage } from '../features/departments/DepartmentsPage';
import { PositionsPage } from '../features/positions/PositionsPage';
import { ApplicationsPage } from '../features/applications/ApplicationsPage';
import { UsersPage } from '../features/users/UsersPage';
import { RoleGroupsPage } from '../features/role-groups/RoleGroupsPage';
import { UserProfilePage } from '../features/profile/UserProfilePage';
import { ProtectedRoute } from './guards/ProtectedRoute';

export const adminRoutes: RouteObject[] = [
  {
    path: '/admin',
    element: (
      <ProtectedRoute allowedPortalType="ADMIN" moduleName="Cổng Quản trị">
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: (
          <ProtectedRoute requiredPermissions={['dashboard:read']} moduleName="Tổng quan">
            <DashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard',
        element: (
          <ProtectedRoute requiredPermissions={['dashboard:read']} moduleName="Tổng quan">
            <DashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'pipeline',
        element: (
          <ProtectedRoute
            requiredPermissions={['application:read', 'application:read:all']}
            matchAnyPermission
            moduleName="Kanban Pipeline"
          >
            <ApplicationsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'jobs',
        element: (
          <ProtectedRoute requiredPermissions={['job:read']} moduleName="Yêu cầu tuyển dụng">
            <JobsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'jobs/:id',
        element: (
          <ProtectedRoute requiredPermissions={['job:read']} moduleName="Chi tiết yêu cầu tuyển dụng">
            <JobDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'candidates',
        element: (
          <ProtectedRoute
            requiredPermissions={['application:read', 'application:read:all', 'candidate:read']}
            matchAnyPermission
            moduleName="Ứng viên"
          >
            <CandidatesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'candidates/:id',
        element: (
          <ProtectedRoute
            requiredPermissions={['application:read', 'application:read:all', 'candidate:read:detail']}
            matchAnyPermission
            moduleName="Chi tiết ứng viên"
          >
            <CandidateDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'leader-slots',
        element: (
          <ProtectedRoute
            requiredPermissions={['leader_slot:read:my']}
            moduleName="Thời gian phỏng vấn"
          >
            <LeaderSlotsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'interviews',
        element: (
          <ProtectedRoute
            requiredPermissions={['interview:read', 'interview:read:all']}
            matchAnyPermission
            moduleName="Lịch phỏng vấn"
          >
            <InterviewsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'interviews/:id',
        element: (
          <ProtectedRoute
            requiredPermissions={['interview:read', 'interview:read:all']}
            matchAnyPermission
            moduleName="Chi tiết lịch phỏng vấn"
          >
            <InterviewDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'reports',
        element: (
          <ProtectedRoute requiredPermissions={['report:read']} moduleName="Báo cáo tuyển dụng">
            <ReportsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'notifications',
        element: <NotificationsPage />,
      },
      {
        path: 'employees',
        element: (
          <ProtectedRoute requiredPermissions={['employee:read']} moduleName="Nhân viên">
            <EmployeesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'employees/:id',
        element: (
          <ProtectedRoute requiredPermissions={['employee:read']} moduleName="Chi tiết nhân viên">
            <EmployeeDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'departments',
        element: (
          <ProtectedRoute requiredPermissions={['department:read']} moduleName="Phòng ban">
            <DepartmentsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'positions',
        element: (
          <ProtectedRoute requiredPermissions={['position:read']} moduleName="Chức vụ">
            <PositionsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'role-groups',
        element: (
          <ProtectedRoute requiredPermissions={['role_group:read']} moduleName="Nhóm quyền">
            <RoleGroupsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'users',
        element: (
          <ProtectedRoute requiredPermissions={['user:read']} moduleName="Tài khoản & Vai trò">
            <UsersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'profile',
        element: <UserProfilePage />,
      },
    ],
  },
];

export default adminRoutes;
