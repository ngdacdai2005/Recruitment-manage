import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CandidateDashboard } from './components/CandidateDashboardView';
import { ApplicationTrackingPage } from './components/ApplicationTrackingView';
import { Application, Interview } from '@/types';
import { applicationApi, interviewApi } from '@/api';
import { ROUTES } from '@/constants/routes.constants';
import { useRealtimeEvent } from '@/context/RealtimeContext';

export const CandidateDashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const [applications, setApplications] = useState<Application[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [trackingApp, setTrackingApp] = useState<Application | null>(null);

  const loadCandidateOverview = useCallback(() => {
    applicationApi
      .getMyApplications()
      .then((res) => {
        const list = res || [];
        setApplications(list);
        setTrackingApp((prev) => (prev ? list.find((a) => a.id === prev.id) || prev : null));
      })
      .catch((err) => {
        console.warn('Could not load my applications:', err);
      });

    interviewApi
      .getCandidateInterviews()
      .then((res: Interview[]) => {
        setInterviews(res || []);
      })
      .catch((err: any) => {
        console.warn('Could not load my interviews:', err);
      });
  }, []);

  useEffect(() => {
    loadCandidateOverview();
  }, [loadCandidateOverview]);

  useRealtimeEvent(
    ['APPLICATION_UPDATED', 'INTERVIEW_UPDATED', 'VISIBILITY_SYNC'],
    loadCandidateOverview
  );

  if (trackingApp) {
    return (
      <ApplicationTrackingPage
        application={trackingApp}
        onBack={() => setTrackingApp(null)}
        onApplicationUpdated={(updated) => {
          setTrackingApp(updated);
          setApplications((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        }}
      />
    );
  }

  return (
    <CandidateDashboard
      applications={applications}
      interviews={interviews}
      onViewTracking={(app: Application) => setTrackingApp(app)}
      onNavigateTab={(tab: string) => {
        if (tab === 'candidate-applications') navigate(ROUTES.CANDIDATE.APPLICATIONS);
        else if (tab === 'candidate-profile') navigate(ROUTES.CANDIDATE.PROFILE);
        else if (tab === 'candidate-interviews') navigate(ROUTES.CANDIDATE.INTERVIEWS);
        else if (tab === 'candidate-saved-jobs') navigate(ROUTES.CANDIDATE.SAVED_JOBS);
        else if (tab === 'jobs') navigate(ROUTES.PUBLIC.JOBS);
      }}
    />
  );
};
