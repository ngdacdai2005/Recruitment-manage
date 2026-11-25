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
import { UserProfilePage } from '../features/profile/UserProfilePage';
import { ProtectedRoute } from './guards/ProtectedRoute';

export const adminRoutes: RouteObject[] = [
  {
    path: '/admin',
    element: (
      <ProtectedRoute
        allowedRoles={[
          'ROLE_ADMIN',
          'ROLE_HR',
          'ROLE_LEADER',
          'ROLE_SUPER_ADMIN',
          'ROLE_HR_MANAGER',
          'ROLE_RECRUITER',
          'ROLE_INTERVIEWER',
          'ROLE_DEPARTMENT_HEAD',
          'ROLE_TALENT_SOURCER',
          'ROLE_HR_ASSISTANT',
          'ROLE_SYSTEM_AUDITOR',
        ]}
      >
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <DashboardPage />,
      },
      {
        path: 'dashboard',
        element: <DashboardPage />,
      },
      {
        path: 'pipeline',
        element: (
          <ProtectedRoute
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_RECRUITER',
              'ROLE_TALENT_SOURCER',
            ]}
            moduleName="Kanban Pipeline"
          >
            <ApplicationsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'jobs',
        element: (
          <ProtectedRoute
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_RECRUITER',
              'ROLE_DEPARTMENT_HEAD',
              'ROLE_TALENT_SOURCER',
            ]}
            moduleName="Yêu cầu tuyển dụng"
          >
            <JobsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'jobs/:id',
        element: (
          <ProtectedRoute
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_RECRUITER',
              'ROLE_DEPARTMENT_HEAD',
              'ROLE_TALENT_SOURCER',
            ]}
            moduleName="Chi tiết yêu cầu tuyển dụng"
          >
            <JobDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'candidates',
        element: (
          <ProtectedRoute
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_RECRUITER',
              'ROLE_INTERVIEWER',
              'ROLE_DEPARTMENT_HEAD',
              'ROLE_TALENT_SOURCER',
              'ROLE_HR_ASSISTANT',
            ]}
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
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_RECRUITER',
              'ROLE_INTERVIEWER',
              'ROLE_DEPARTMENT_HEAD',
              'ROLE_TALENT_SOURCER',
              'ROLE_HR_ASSISTANT',
            ]}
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
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_INTERVIEWER',
              'ROLE_DEPARTMENT_HEAD',
            ]}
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
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_RECRUITER',
              'ROLE_INTERVIEWER',
              'ROLE_DEPARTMENT_HEAD',
              'ROLE_HR_ASSISTANT',
            ]}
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
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_RECRUITER',
              'ROLE_INTERVIEWER',
              'ROLE_DEPARTMENT_HEAD',
              'ROLE_HR_ASSISTANT',
            ]}
            moduleName="Chi tiết lịch phỏng vấn"
          >
            <InterviewDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'reports',
        element: (
          <ProtectedRoute
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_RECRUITER',
              'ROLE_SYSTEM_AUDITOR',
            ]}
            moduleName="Báo cáo tuyển dụng"
          >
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
          <ProtectedRoute
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_RECRUITER',
            ]}
            moduleName="Nhân viên"
          >
            <EmployeesPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'employees/:id',
        element: (
          <ProtectedRoute
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_RECRUITER',
            ]}
            moduleName="Chi tiết nhân viên"
          >
            <EmployeeDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'departments',
        element: (
          <ProtectedRoute
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_DEPARTMENT_HEAD',
            ]}
            moduleName="Phòng ban"
          >
            <DepartmentsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'positions',
        element: (
          <ProtectedRoute
            allowedRoles={[
              'ROLE_ADMIN',
              'ROLE_HR',
              'ROLE_LEADER',
              'ROLE_SUPER_ADMIN',
              'ROLE_HR_MANAGER',
              'ROLE_DEPARTMENT_HEAD',
            ]}
            moduleName="Chức vụ"
          >
            <PositionsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'users',
        element: (
          <ProtectedRoute
            allowedRoles={['ROLE_ADMIN', 'ROLE_HR', 'ROLE_SUPER_ADMIN', 'ROLE_HR_MANAGER']}
            moduleName="Phân quyền & Tài khoản"
          >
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
