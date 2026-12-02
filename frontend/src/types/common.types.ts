export type ID = number | string;

export type Gender = 'FEMALE' | 'MALE' | 'OTHER';

export type ContractType = 'OFFICIAL' | 'PROBATION' | 'PART_TIME' | 'INTERN';

export type UserRole =
  | 'ROLE_ADMIN'
  | 'ROLE_HR'
  | 'ROLE_LEADER'
  | 'ROLE_CANDIDATE'
  // Backward compatibility & dynamic role groups
  | 'ROLE_SUPER_ADMIN'
  | 'ROLE_HR_MANAGER'
  | 'ROLE_RECRUITER'
  | 'ROLE_INTERVIEWER'
  | 'ROLE_DEPARTMENT_HEAD'
  | 'ROLE_TALENT_SOURCER'
  | 'ROLE_HR_ASSISTANT'
  | 'ROLE_SYSTEM_AUDITOR'
  | 'ROLE_GUEST'
  | (string & {});

export interface PaginationParams {
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface BaseEntity {
  id: number;
  createdAt?: string;
  updatedAt?: string;
}
