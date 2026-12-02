import React, { useState, useEffect, useCallback } from 'react';
import { RouteObject } from 'react-router-dom';
import { CandidateLayout } from '../layouts/CandidateLayout';
import { CandidateDashboardPage } from '../features/candidate-portal/CandidateDashboardPage';
import { CandidateProfilePage as ProfilePage } from '../features/candidate-portal/CandidateProfilePage';
import { CandidateProfilePage as MyCVPage } from '../features/candidate-portal/CandidateProfilePage';
import { MyApplicationsPage } from '../features/candidate-portal/MyApplicationsPage';
import { CandidateInterviewsPage } from '../features/candidate-portal/CandidateInterviewsPage';
import { SavedJobsPage } from '../features/candidate-portal/SavedJobsPage';
import { NotificationsPage } from '../features/notifications/NotificationsPage';
import { ProtectedRoute } from './guards/ProtectedRoute';
import { RoleGuard } from './guards/RoleGuard';
import { Interview } from '../types';
import { interviewApi } from '../api';
import { useRealtimeEvent } from '../context/RealtimeContext';

const CandidateInterviewsWrapper: React.FC = () => {
  const [interviews, setInterviews] = useState<Interview[]>([]);

  const loadCandidateInterviews = useCallback(() => {
    interviewApi.getCandidateInterviews()
      .then((res: Interview[]) => {
        setInterviews(res || []);
      })
      .catch((err: any) => {
        console.warn('Could not load candidate interviews:', err);
      });
  }, []);

  useEffect(() => {
    loadCandidateInterviews();
  }, [loadCandidateInterviews]);

  useRealtimeEvent(
    ['INTERVIEW_UPDATED', 'APPLICATION_UPDATED', 'VISIBILITY_SYNC'],
    loadCandidateInterviews
  );

  return (
    <CandidateInterviewsPage
      interviews={interviews}
      onInterviewUpdated={(updated) => {
        setInterviews((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      }}
    />
  );
};

export const candidateRoutes: RouteObject[] = [
  {
    path: '/candidate',
    element: (
      <ProtectedRoute allowedPortalType="CANDIDATE">
        <RoleGuard allowedPortalType="CANDIDATE">
          <CandidateLayout />
        </RoleGuard>
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: (
          <ProtectedRoute requiredPermissions={['candidate_portal:dashboard']} moduleName="Tổng quan ứng viên">
            <CandidateDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'dashboard',
        element: (
          <ProtectedRoute requiredPermissions={['candidate_portal:dashboard']} moduleName="Tổng quan ứng viên">
            <CandidateDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'profile',
        element: (
          <ProtectedRoute requiredPermissions={['candidate_portal:profile']} moduleName="Hồ sơ & CV của tôi">
            <ProfilePage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'applications',
        element: (
          <ProtectedRoute requiredPermissions={['candidate_portal:application_manage']} moduleName="Hồ sơ đã nộp">
            <MyApplicationsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'interviews',
        element: (
          <ProtectedRoute requiredPermissions={['candidate_portal:interview']} moduleName="Lịch phỏng vấn">
            <CandidateInterviewsWrapper />
          </ProtectedRoute>
        ),
      },
      {
        path: 'saved-jobs',
        element: (
          <ProtectedRoute requiredPermissions={['candidate_portal:saved_job']} moduleName="Việc làm đã lưu">
            <SavedJobsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'notifications',
        element: <NotificationsPage />,
      },
      {
        path: 'cv',
        element: (
          <ProtectedRoute requiredPermissions={['candidate_portal:profile']} moduleName="CV của tôi">
            <MyCVPage />
          </ProtectedRoute>
        ),
      },
    ],
  },
];

export default candidateRoutes;
