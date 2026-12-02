import { UserRole, Gender, ContractType } from './common.types';
export * from './common.types';
export * from './api.types';

export interface User {
  id: number;
  email: string;
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  role: UserRole;
  roleCode?: string;
  roleDisplayName?: string;
  portalType?: 'ADMIN' | 'CANDIDATE';
  permissions?: string[];
  isActive?: boolean;
}

export interface Department {
  id: number;
  name: string;
  code: string;
  description: string;
}

export type JobStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'REJECTED' | 'CLOSED';

export interface Job {
  id: number;
  requestCode?: string;
  title: string;
  slug: string;
  department: Department;
  position?: Position;
  jobLevel: string; // Intern, Fresher, Junior, Middle, Senior, Lead
  employmentType: string; // Full-time, Part-time, Remote, Hybrid
  location: string;
  salaryMin?: number;
  salaryMax?: number;
  isSalaryNegotiable?: boolean;
  experienceYears?: string;
  quantity: number;
  hiredCount?: number;
  description: string;
  requirements: string;
  benefits: string;
  deadline: string;
  status: JobStatus;
  createdBy?: {
    id: number;
    fullName: string;
    email?: string;
    avatarUrl?: string;
  };
  createdAt: string;
}

export interface CandidateSkill {
  id: number;
  skillName: string;
  proficiencyLevel: string;
}

export interface CandidateExperience {
  id: number;
  companyName: string;
  position: string;
  startDate: string;
  endDate?: string;
  isCurrent: boolean;
  description: string;
}

export interface CandidateEducation {
  id: number;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  graduationYear?: number;
}

export interface Candidate {
  id: number;
  userId: number;
  fullName: string;
  email: string;
  phone?: string;
  address?: string;
  headline?: string;
  summary?: string;
  currentCvUrl?: string;
  skills: CandidateSkill[];
  experiences: CandidateExperience[];
  educations: CandidateEducation[];
}

export type ApplicationStatus = 
  | 'APPLIED'
  | 'SENT_TO_LEADER'
  | 'PENDING_SCHEDULE'
  | 'INTERVIEW_SCHEDULED'
  | 'INTERVIEW_PASSED'
  | 'HIRED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'SCREENING'
  | 'INTERVIEW'
  | 'ASSESSMENT'
  | 'OFFER';

export interface Application {
  id: number;
  candidate: {
    id: number;
    fullName: string;
    email: string;
    phone?: string;
    headline?: string;
  };
  job: {
    id: number;
    requestCode?: string;
    title: string;
    status?: JobStatus;
    quantity?: number;
    hiredCount?: number;
    department: {
      id?: number;
      name: string;
      code: string;
      description?: string;
    };
    location: string;
  };
  resumeUrl: string;
  resumeFilename?: string;
  coverLetter?: string;
  expectedSalary?: number;
  availableDate?: string;
  source?: string;
  experienceYears?: string;
  createdBy?: {
    id: number;
    fullName: string;
    email?: string;
  };
  currentStatus: ApplicationStatus;
  rejectionReason?: string;
  assignedLeader?: {
    id: number;
    fullName: string;
    email: string;
    phone?: string;
    avatarUrl?: string;
  };
  leaderReviewNote?: string;
  leaderReviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationHistory {
  id: number;
  fromStatus?: ApplicationStatus;
  toStatus: ApplicationStatus;
  note?: string;
  rejectionReason?: string;
  changedByName?: string;
  createdAt: string;
}

export interface Interview {
  id: number;
  applicationId?: number;
  interviewerId?: number;
  application?: Application;
  interviewer?: User;
  candidateName?: string;
  jobTitle?: string;
  interviewerName?: string;
  scheduledAt: string;
  durationMinutes: number;
  interviewType: 'ONLINE' | 'OFFLINE';
  locationOrLink: string;
  notes?: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED';
  evaluation?: InterviewEvaluation;
}

export interface InterviewEvaluation {
  id?: number;
  technicalScore: number;
  communicationScore: number;
  problemSolvingScore: number;
  teamworkScore: number;
  generalNotes: string;
  result: 'PASS' | 'FAIL' | 'PENDING';
  submittedBy?: User;
  createdAt?: string;
}

export interface LeaderInterviewSlot {
  id: number;
  leader?: User;
  slotDate: string;
  startTime: string;
  endTime: string;
  isBooked?: boolean;
  interviewId?: number;
  source?: 'WEEKLY' | 'EXTRA' | string;
  note?: string;
  createdAt?: string;
}

export interface LeaderSlotSummary {
  slots: LeaderInterviewSlot[];
  totalSlots: number;
  upcomingSlots: number;
  daysWithSlots: number;
}

export interface WeeklyScheduleTimeBlock {
  id?: number;
  startTime: string;
  endTime: string;
}

export interface WeeklyScheduleDay {
  dayOfWeek: number; // 1 = Monday ... 7 = Sunday
  enabled: boolean;
  blocks: WeeklyScheduleTimeBlock[];
}

export interface LeaderOpenSlotItem {
  startTime: string;
  endTime: string;
  source: 'WEEKLY' | 'EXTRA' | string;
  exceptionId?: number | null;
}

export interface LeaderBookedInterviewItem {
  interviewId: number;
  applicationId?: number | null;
  candidateName: string;
  jobTitle: string;
  scheduledAt: string;
  startTime: string;
  endTime: string;
  interviewType: string;
  status: string;
}

export interface LeaderAvailabilityExceptionItem {
  id: number;
  exceptionDate: string;
  exceptionType: 'AVAILABLE' | 'BUSY';
  startTime?: string | null;
  endTime?: string | null;
  isFullDay: boolean;
  reason?: string | null;
}

export interface LeaderWeekDayColumn {
  date: string;
  dayOfWeek: number;
  isToday: boolean;
  availableSlots: LeaderOpenSlotItem[];
  bookedInterviews: LeaderBookedInterviewItem[];
  exceptions: LeaderAvailabilityExceptionItem[];
}

export interface LeaderWeekAvailability {
  weekStart: string;
  weekEnd: string;
  totalHours: number;
  availableSlotCount: number;
  bookedInterviewCount: number;
  utilizationPercent: number;
  hasWeeklyScheduleConfigured: boolean;
  days: LeaderWeekDayColumn[];
  weeklySchedules: WeeklyScheduleDay[];
}

export interface RecentJobItem {
  id: number;
  requestCode: string;
  title: string;
  jobLevel: string;
  quantity: number;
  hiredCount: number;
  status: JobStatus;
  createdAt: string;
}

export interface TodayInterviewItem {
  id: number;
  applicationId?: number;
  candidateName: string;
  jobTitle?: string;
  interviewerName?: string;
  scheduledAt: string;
  durationMinutes?: number;
  interviewType?: string;
  status: string;
}

export interface TopPositionItem {
  name: string;
  totalCount: number;
  requestCount: number;
  applicationCount: number;
}

export interface DashboardStats {
  totalJobs?: number;
  totalPublishedJobs: number;
  rejectedJobs?: number;
  closedJobs?: number;
  totalCandidates: number;
  totalApplications: number;
  inProgressApplications?: number;
  totalInterviews: number;
  interviewsToday?: number;
  totalHired: number;
  rejectedApplications?: number;
  statusBreakdown: Partial<Record<ApplicationStatus, number>> & Record<string, number>;
  jobStatusBreakdown?: Record<string, number>;
  sourceBreakdown?: Record<string, number>;
  recentJobs?: RecentJobItem[];
  todayInterviews?: TodayInterviewItem[];
  topPositions?: TopPositionItem[];
  conversionRate: number;
}

export interface RecruitmentReport {
  totalRequests: number;
  hiredRate: number;
  inProgressCandidates: number;
  completionRate: number;
  avgTimeToHireDays: number;
  monthlyRequests: { month: string; count: number }[];
  jobEffectiveness: {
    jobId: number;
    jobTitle: string;
    totalCandidates: number;
    passRate: number;
    failRate: number;
  }[];
  monthlyDetails: {
    monthLabel: string;
    requests: number;
    candidates: number;
    cvPassed: number;
    interviews: number;
    hired: number;
    rate: number;
  }[];
}


export interface Position {
  id: number;
  name: string;
  code: string;
  description?: string;
  departmentId?: number;
  departmentName?: string;
  isActive: boolean;
  createdAt?: string;
}

export interface Employee {
  id: number;
  userId: number;
  employeeCode: string;
  email: string;
  fullName: string;
  shortName?: string;
  phone: string;
  gender: Gender;
  genderCode?: number;
  dob?: string;
  address?: string;
  avatar?: string;
  profile?: string;
  cccd?: string;
  cccdIssueDate?: string;
  cccdIssuePlace?: string;
  bankAccount?: string;
  bankName?: string;
  joinDate: string;
  contractType: ContractType;
  contractStartDate?: string;
  contractEndDate?: string;
  departmentId?: number;
  departmentName?: string;
  positionId?: number;
  positionName?: string;
  jobLevel?: string;
  sourceApplicationId?: number;
  roleName?: string;
  status: number;
  isDelete: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoleGroup {
  id: number;
  code: string;
  name: string;
  displayName: string;
  portalType: 'ADMIN' | 'CANDIDATE';
  description?: string;
  isSystem: boolean;
  userCount: number;
  permissionIds: number[];
  permissionCodes: string[];
}

export interface PermissionItem {
  id: number;
  moduleId: number;
  moduleCode: string;
  moduleNameVi: string;
  moduleNameEn: string;
  code: string;
  nameVi: string;
  nameEn: string;
  description?: string;
  isSystem: boolean;
}

export interface PermissionModuleItem {
  id: number;
  code: string;
  nameVi: string;
  nameEn: string;
  color: string;
  sortOrder: number;
  isSystem: boolean;
  permissionCount: number;
}

