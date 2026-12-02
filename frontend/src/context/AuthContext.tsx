import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { User, UserRole } from '../types';
import { authApi, checkBackendHealth, savedJobApi, getToken, removeToken, RegisterRequest } from '../api';

interface AuthContextType {
  currentUser: User | null;
  currentRole: UserRole | null;
  permissions: string[];
  portalType: 'ADMIN' | 'CANDIDATE';
  activePortal: 'PUBLIC' | 'CANDIDATE' | 'ADMIN';
  isBackendOnline: boolean;
  isLoading: boolean;
  hasPermission: (required: string | string[]) => boolean;
  hasAnyPermission: (required: string[]) => boolean;
  refreshCurrentUser: () => Promise<void>;
  setActivePortal: (portal: 'PUBLIC' | 'CANDIDATE' | 'ADMIN') => void;
  setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
  loginAs: (role: UserRole) => Promise<void> | void;
  login: (email: string, pass: string) => Promise<User | null>;
  register: (data: RegisterRequest) => Promise<User>;
  logout: () => void;
  savedJobIds: number[];
  toggleSaveJob: (jobId: number) => Promise<void>;
  checkConnection: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const resolvePortalType = (user: User | null): 'ADMIN' | 'CANDIDATE' => {
  if (!user) return 'CANDIDATE';
  if (user.portalType === 'CANDIDATE' || user.portalType === 'ADMIN') {
    return user.portalType;
  }
  return user.role === 'ROLE_CANDIDATE' ? 'CANDIDATE' : 'ADMIN';
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activePortal, setActivePortal] = useState<'PUBLIC' | 'CANDIDATE' | 'ADMIN'>('PUBLIC');
  const [savedJobIds, setSavedJobIds] = useState<number[]>([]);
  const [isBackendOnline, setIsBackendOnline] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const checkConnection = async (): Promise<boolean> => {
    const isOnline = await checkBackendHealth();
    setIsBackendOnline(isOnline);
    return isOnline;
  };

  const refreshCurrentUser = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    try {
      const me = await authApi.getCurrentUser();
      if (me && me.id) {
        setCurrentUser(me);
        setActivePortal(resolvePortalType(me) === 'CANDIDATE' ? 'CANDIDATE' : 'ADMIN');
      }
    } catch (err: any) {
      if (err?.status === 401 || err?.response?.status === 401) {
        removeToken();
        setCurrentUser(null);
      }
    }
  }, []);

  useEffect(() => {
    checkConnection();
    const interval = setInterval(checkConnection, 10000);

    const initSession = async () => {
      const token = getToken();
      if (!token) {
        setCurrentUser(null);
        setActivePortal('PUBLIC');
        setIsLoading(false);
        return;
      }
      try {
        const me = await authApi.getCurrentUser();
        if (me && me.id) {
          setCurrentUser(me);
          setActivePortal(resolvePortalType(me) === 'CANDIDATE' ? 'CANDIDATE' : 'ADMIN');
        }
      } catch (err: any) {
        if (err?.status === 401 || err?.response?.status === 401) {
          removeToken();
          setCurrentUser(null);
          setActivePortal('PUBLIC');
        } else {
          console.warn('Backend tạm thời không phản hồi phiên xác thực:', err);
        }
      }
      setIsLoading(false);
    };
    initSession();

    return () => clearInterval(interval);
  }, []);

  const permissions = useMemo(() => currentUser?.permissions ?? [], [currentUser?.permissions]);
  const portalType = useMemo(() => resolvePortalType(currentUser), [currentUser]);

  const hasPermission = useCallback(
    (required: string | string[]): boolean => {
      if (!currentUser) return false;
      const list = Array.isArray(required) ? required : [required];
      if (list.length === 0) return true;
      return list.every((code) => permissions.includes(code));
    },
    [currentUser, permissions]
  );

  const hasAnyPermission = useCallback(
    (required: string[]): boolean => {
      if (!currentUser) return false;
      if (required.length === 0) return true;
      return required.some((code) => permissions.includes(code));
    },
    [currentUser, permissions]
  );

  useEffect(() => {
    if (currentUser && portalType === 'CANDIDATE' && isBackendOnline && permissions.includes('candidate_portal:saved_job')) {
      savedJobApi.getSavedJobs()
        .then(saved => {
          if (saved && Array.isArray(saved)) {
            setSavedJobIds(saved.map(item => item.job?.id || (item as any).jobId).filter(Boolean));
          }
        })
        .catch(() => { });
    } else if (!currentUser) {
      setSavedJobIds([]);
    }
  }, [currentUser?.id, portalType, isBackendOnline, permissions]);

  const loginAs = async (role: UserRole) => {
    const roleEmailMap: Record<string, string> = {
      ROLE_ADMIN: 'admin@recruitment.com',
      ROLE_SUPER_ADMIN: 'admin@recruitment.com',
      ROLE_HR: 'hr@recruitment.com',
      ROLE_HR_MANAGER: 'hr@recruitment.com',
      ROLE_LEADER: 'leader@recruitment.com',
      ROLE_INTERVIEWER: 'leader@recruitment.com',
      ROLE_CANDIDATE: 'candidate@example.com',
    };

    const targetEmail = roleEmailMap[role] || 'admin@recruitment.com';

    const res = await authApi.login({ email: targetEmail, password: 'password123' });
    if (res && res.accessToken) {
      const user: User = {
        id: res.userId,
        email: res.email,
        fullName: res.fullName,
        role: res.role as UserRole,
        roleCode: res.roleCode,
        roleDisplayName: res.roleDisplayName,
        portalType: res.portalType,
        permissions: res.permissions ?? [],
      };
      setCurrentUser(user);
      setActivePortal(resolvePortalType(user) === 'CANDIDATE' ? 'CANDIDATE' : 'ADMIN');
    }
  };

  const login = async (email: string, pass: string): Promise<User | null> => {
    const res = await authApi.login({ email, password: pass });
    if (res && res.accessToken) {
      const user: User = {
        id: res.userId,
        email: res.email,
        fullName: res.fullName,
        role: res.role as UserRole,
        roleCode: res.roleCode,
        roleDisplayName: res.roleDisplayName,
        portalType: res.portalType,
        permissions: res.permissions ?? [],
      };
      setCurrentUser(user);
      setActivePortal(resolvePortalType(user) === 'CANDIDATE' ? 'CANDIDATE' : 'ADMIN');
      return user;
    }
    return null;
  };

  const register = async (data: RegisterRequest): Promise<User> => {
    const res = await authApi.register(data);
    if (res && res.accessToken) {
      const user: User = {
        id: res.userId,
        email: res.email,
        fullName: res.fullName,
        role: res.role as UserRole,
        roleCode: res.roleCode,
        roleDisplayName: res.roleDisplayName,
        portalType: res.portalType,
        permissions: res.permissions ?? [],
      };
      setCurrentUser(user);
      setActivePortal('CANDIDATE');
      return user;
    }
    throw new Error('Đăng ký không thành công');
  };

  const logout = () => {
    authApi.logout().catch(() => { });
    removeToken();
    setCurrentUser(null);
    setSavedJobIds([]);
    setActivePortal('PUBLIC');
  };

  const toggleSaveJob = async (jobId: number) => {
    if (!currentUser) {
      alert('Vui lòng đăng nhập với tài khoản Ứng viên để lưu việc làm này vào danh sách theo dõi.');
      return;
    }
    if (!hasPermission('candidate_portal:saved_job')) {
      alert('Tính năng lưu việc làm chỉ dành riêng cho tài khoản Ứng viên hoặc tài khoản được cấp quyền.');
      return;
    }

    try {
      const res = await savedJobApi.toggleSavedJob(jobId);
      if (res.saved) {
        setSavedJobIds(prev => [...prev, jobId]);
      } else {
        setSavedJobIds(prev => prev.filter(id => id !== jobId));
      }
    } catch (err: any) {
      console.error('Failed to toggle saved job in backend:', err);
      alert(err.message || 'Không thể cập nhật danh sách việc làm đã lưu.');
    }
  };

  return (
    <AuthContext.Provider value={{
      currentUser,
      currentRole: currentUser?.role || null,
      permissions,
      portalType,
      activePortal,
      isBackendOnline,
      isLoading,
      hasPermission,
      hasAnyPermission,
      refreshCurrentUser,
      setActivePortal,
      setCurrentUser,
      loginAs,
      login,
      register,
      logout,
      savedJobIds,
      toggleSaveJob,
      checkConnection
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
