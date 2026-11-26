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
      <ProtectedRoute>
        <RoleGuard allowedRoles={['ROLE_CANDIDATE']}>
          <CandidateLayout />
        </RoleGuard>
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <CandidateDashboardPage />,
      },
      {
        path: 'dashboard',
        element: <CandidateDashboardPage />,
      },
      {
        path: 'profile',
        element: <ProfilePage />,
      },
      {
        path: 'applications',
        element: <MyApplicationsPage />,
      },
      {
        path: 'interviews',
        element: <CandidateInterviewsWrapper />,
      },
      {
        path: 'saved-jobs',
        element: <SavedJobsPage />,
      },
      {
        path: 'notifications',
        element: <NotificationsPage />,
      },
      {
        path: 'cv',
        element: <MyCVPage />,
      },
    ],
  },
];

export default candidateRoutes;
