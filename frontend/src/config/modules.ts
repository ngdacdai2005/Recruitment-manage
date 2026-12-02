import { UserRole } from '../types';

export interface AppModule {
  key: string;
  portal: 'ADMIN' | 'CANDIDATE';
  path: string;
  label: string;
  description: string;
  icon: string;
  group: 'ATS' | 'HRM' | 'SYSTEM' | 'CANDIDATE';
  groupLabel: string;
  allowedRoles: UserRole[];
  requiredPermissions?: string[];
  matchAnyPermission?: boolean;
  badge?: string;
}

export const APP_MODULES: AppModule[] = [
  // ==========================================
  // CỔNG QUẢN TRỊ TUYỂN DỤNG (ADMIN / HR / LEADER / CUSTOM)
  // ==========================================
  {
    key: 'dashboard',
    portal: 'ADMIN',
    path: '/admin/dashboard',
    label: 'Tổng quan',
    description: 'Thống kê chỉ số tuyển dụng, nguồn ứng viên và yêu cầu gần đây',
    icon: 'LayoutDashboard',
    group: 'ATS',
    groupLabel: 'Tuyển dụng',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER'],
    requiredPermissions: ['dashboard:read'],
  },
  {
    key: 'jobs',
    portal: 'ADMIN',
    path: '/admin/jobs',
    label: 'Yêu cầu tuyển dụng',
    description: 'Quản lý danh sách các yêu cầu tuyển dụng, duyệt và xuất bản tin',
    icon: 'Briefcase',
    group: 'ATS',
    groupLabel: 'Tuyển dụng',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER'],
    requiredPermissions: ['job:read'],
  },
  {
    key: 'candidates',
    portal: 'ADMIN',
    path: '/admin/candidates',
    label: 'Ứng viên',
    description: 'Quản trị toàn bộ ứng viên, gửi Leader duyệt CV và chuyển vòng tuyển',
    icon: 'UserCheck',
    group: 'ATS',
    groupLabel: 'Tuyển dụng',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER'],
    requiredPermissions: ['application:read', 'application:read:all', 'candidate:read'],
    matchAnyPermission: true,
  },
  {
    key: 'pipeline',
    portal: 'ADMIN',
    path: '/admin/pipeline',
    label: 'Kanban Pipeline',
    description: 'Quy trình xử lý hồ sơ ứng viên theo bảng Kanban',
    icon: 'Kanban',
    group: 'ATS',
    groupLabel: 'Tuyển dụng',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER'],
    requiredPermissions: ['application:read', 'application:read:all'],
    matchAnyPermission: true,
  },
  {
    key: 'leader-slots',
    portal: 'ADMIN',
    path: '/admin/leader-slots',
    label: 'Thời gian phỏng vấn',
    description: 'Leader đăng ký các khung giờ có thể phỏng vấn trong 2 tuần tới',
    icon: 'CalendarClock',
    group: 'ATS',
    groupLabel: 'Tuyển dụng',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_LEADER'],
    requiredPermissions: ['leader_slot:read:my'],
  },
  {
    key: 'interviews',
    portal: 'ADMIN',
    path: '/admin/interviews',
    label: 'Lịch phỏng vấn',
    description: 'Điều phối lịch phỏng vấn theo khung giờ Leader và chấm điểm ứng viên',
    icon: 'Calendar',
    group: 'ATS',
    groupLabel: 'Tuyển dụng',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER'],
    requiredPermissions: ['interview:read', 'interview:read:all'],
    matchAnyPermission: true,
  },
  {
    key: 'reports',
    portal: 'ADMIN',
    path: '/admin/reports',
    label: 'Báo cáo',
    description: 'Tổng quan hiệu quả tuyển dụng theo thời gian, vị trí và xuất Excel',
    icon: 'BarChart3',
    group: 'ATS',
    groupLabel: 'Tuyển dụng',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER'],
    requiredPermissions: ['report:read'],
  },
  {
    key: 'notifications',
    portal: 'ADMIN',
    path: '/admin/notifications',
    label: 'Thông báo',
    description: 'Thông báo điều phối hồ sơ, lịch phỏng vấn và hệ thống',
    icon: 'Bell',
    group: 'ATS',
    groupLabel: 'Tuyển dụng',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER'],
    requiredPermissions: [],
  },

  // ==========================================
  // NHÓM TỔ CHỨC & NHÂN SỰ (Core HRM)
  // ==========================================
  {
    key: 'employees',
    portal: 'ADMIN',
    path: '/admin/employees',
    label: 'Nhân viên',
    description: 'Quản lý hồ sơ nhân viên, hợp đồng, CCCD và ngân hàng',
    icon: 'Users',
    group: 'HRM',
    groupLabel: 'Nhân sự',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER'],
    requiredPermissions: ['employee:read'],
  },
  {
    key: 'departments',
    portal: 'ADMIN',
    path: '/admin/departments',
    label: 'Phòng ban',
    description: 'Cơ cấu tổ chức phòng ban và khối chuyên môn',
    icon: 'Building2',
    group: 'HRM',
    groupLabel: 'Nhân sự',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER'],
    requiredPermissions: ['department:read'],
  },
  {
    key: 'positions',
    portal: 'ADMIN',
    path: '/admin/positions',
    label: 'Chức vụ',
    description: 'Quản lý danh mục chức vụ và vị trí công việc theo phòng ban',
    icon: 'BadgeCheck',
    group: 'HRM',
    groupLabel: 'Nhân sự',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR', 'ROLE_LEADER'],
    requiredPermissions: ['position:read'],
  },

  // ==========================================
  // HỆ THỐNG & PHÂN QUYỀN
  // ==========================================
  {
    key: 'role-groups',
    portal: 'ADMIN',
    path: '/admin/role-groups',
    label: 'Nhóm quyền',
    description: 'Phân quyền mềm: quản lý nhóm quyền, quyền chi tiết và module hệ thống',
    icon: 'Shield',
    group: 'SYSTEM',
    groupLabel: 'Hệ thống',
    allowedRoles: ['ROLE_ADMIN'],
    requiredPermissions: ['role_group:read'],
  },
  {
    key: 'users',
    portal: 'ADMIN',
    path: '/admin/users',
    label: 'Tài khoản & Vai trò',
    description: 'Quản lý tài khoản người dùng, gán nhóm quyền và trạng thái hoạt động',
    icon: 'ShieldCheck',
    group: 'SYSTEM',
    groupLabel: 'Hệ thống',
    allowedRoles: ['ROLE_ADMIN', 'ROLE_HR'],
    requiredPermissions: ['user:read'],
  },

  // ==========================================
  // CỔNG ỨNG VIÊN (CANDIDATE PORTAL)
  // ==========================================
  {
    key: 'candidate-dashboard',
    portal: 'CANDIDATE',
    path: '/candidate/dashboard',
    label: 'Tổng quan',
    description: 'Theo dõi tổng quan tiến trình ứng tuyển cá nhân',
    icon: 'LayoutDashboard',
    group: 'CANDIDATE',
    groupLabel: 'Ứng tuyển',
    allowedRoles: ['ROLE_CANDIDATE'],
    requiredPermissions: ['candidate_portal:dashboard'],
  },
  {
    key: 'candidate-applications',
    portal: 'CANDIDATE',
    path: '/candidate/applications',
    label: 'Hồ sơ đã nộp',
    description: 'Danh sách đơn ứng tuyển và tiến độ xử lý hồ sơ',
    icon: 'FileText',
    group: 'CANDIDATE',
    groupLabel: 'Ứng tuyển',
    allowedRoles: ['ROLE_CANDIDATE'],
    requiredPermissions: ['candidate_portal:application_manage'],
  },
  {
    key: 'candidate-interviews',
    portal: 'CANDIDATE',
    path: '/candidate/interviews',
    label: 'Lịch phỏng vấn',
    description: 'Xem thời gian, địa điểm và link phỏng vấn của bạn',
    icon: 'Calendar',
    group: 'CANDIDATE',
    groupLabel: 'Ứng tuyển',
    allowedRoles: ['ROLE_CANDIDATE'],
    requiredPermissions: ['candidate_portal:interview'],
  },
  {
    key: 'candidate-saved-jobs',
    portal: 'CANDIDATE',
    path: '/candidate/saved-jobs',
    label: 'Việc làm đã lưu',
    description: 'Danh sách các vị trí tuyển dụng bạn đã đánh dấu quan tâm',
    icon: 'Bookmark',
    group: 'CANDIDATE',
    groupLabel: 'Ứng tuyển',
    allowedRoles: ['ROLE_CANDIDATE'],
    requiredPermissions: ['candidate_portal:saved_job'],
  },
  {
    key: 'candidate-profile',
    portal: 'CANDIDATE',
    path: '/candidate/profile',
    label: 'Hồ sơ & CV của tôi',
    description: 'Cập nhật thông tin cá nhân, kỹ năng và CV mặc định',
    icon: 'UserCheck',
    group: 'CANDIDATE',
    groupLabel: 'Ứng tuyển',
    allowedRoles: ['ROLE_CANDIDATE'],
    requiredPermissions: ['candidate_portal:profile'],
  },
  {
    key: 'candidate-notifications',
    portal: 'CANDIDATE',
    path: '/candidate/notifications',
    label: 'Thông báo',
    description: 'Thông báo kết quả duyệt hồ sơ và lịch hẹn phỏng vấn',
    icon: 'Bell',
    group: 'CANDIDATE',
    groupLabel: 'Ứng tuyển',
    allowedRoles: ['ROLE_CANDIDATE'],
    requiredPermissions: [],
  },
];

export const getModulesByUser = (
  role?: UserRole | null,
  permissions?: string[],
  portal?: 'ADMIN' | 'CANDIDATE',
  userPortalType?: 'ADMIN' | 'CANDIDATE'
): AppModule[] => {
  if (!role) return [];
  const hasDynamicPerms = Array.isArray(permissions);
  return APP_MODULES.filter((m) => {
    if (portal && m.portal !== portal) return false;
    if (userPortalType && portal && userPortalType !== portal) return false;
    if (hasDynamicPerms) {
      if (!m.requiredPermissions || m.requiredPermissions.length === 0) return true;
      return m.matchAnyPermission
        ? m.requiredPermissions.some((p) => permissions.includes(p))
        : m.requiredPermissions.every((p) => permissions.includes(p));
    }
    return m.allowedRoles.includes(role);
  });
};

export const getModulesByRole = (
  role?: UserRole | null,
  portal?: 'ADMIN' | 'CANDIDATE'
): AppModule[] => {
  if (!role) return [];
  return APP_MODULES.filter(
    (m) => m.allowedRoles.includes(role) && (!portal || m.portal === portal)
  );
};

export const getModuleByPath = (path: string): AppModule | undefined => {
  return APP_MODULES.find((m) => m.path === path || path.startsWith(m.path));
};
