import React, { useMemo, useState } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  ExternalLink,
  LogOut,
  ChevronsLeft,
  ChevronsRight,
  Globe,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import { Footer } from './Footer';
import { getModulesByUser } from '../config/modules';
import { ModuleIcon } from '../components/common/ModuleIcon';
import { brandConfig } from '../config/brand';

interface PortalSidebarLayoutProps {
  portal: 'ADMIN' | 'CANDIDATE';
}

export const PortalSidebarLayout: React.FC<PortalSidebarLayoutProps> = ({ portal }) => {
  const { currentUser, currentRole, permissions, portalType, logout } = useAuth();
  const { unreadCount, isRealtimeConnected } = useRealtime();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const authorizedModules = useMemo(() => {
    return getModulesByUser(currentRole, permissions, portal, portalType);
  }, [currentRole, permissions, portal, portalType]);

  const primaryModules = useMemo(
    () => authorizedModules.filter((m) => m.group === 'ATS' || m.group === 'CANDIDATE'),
    [authorizedModules]
  );
  const orgModules = useMemo(
    () => authorizedModules.filter((m) => m.group === 'HRM'),
    [authorizedModules]
  );
  const systemModules = useMemo(
    () => authorizedModules.filter((m) => m.group === 'SYSTEM'),
    [authorizedModules]
  );

  const homePath = portal === 'CANDIDATE' ? '/candidate/dashboard' : '/admin/dashboard';
  const profilePath = portal === 'CANDIDATE' ? '/candidate/profile' : '/admin/profile';
  const publicLinkPath = portal === 'CANDIDATE' ? '/jobs' : '/';
  const publicLinkLabel = portal === 'CANDIDATE' ? 'Tìm việc mới' : 'Trang tin tuyển dụng';

  const getRoleDisplayName = (role: string | null) => {
    if (currentUser?.roleDisplayName) {
      return currentUser.roleDisplayName;
    }
    switch (role) {
      case 'ROLE_ADMIN':
      case 'ROLE_SUPER_ADMIN':
        return 'Admin';
      case 'ROLE_HR':
      case 'ROLE_HR_MANAGER':
        return 'HR';
      case 'ROLE_LEADER':
      case 'ROLE_INTERVIEWER':
        return 'Leader';
      case 'ROLE_CANDIDATE':
        return 'Ứng viên';
      default:
        return role || 'Người dùng';
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/auth');
  };

  const renderNavItem = (
    mod: (typeof authorizedModules)[number],
    isMobile: boolean
  ) => {
    const isNotificationItem = mod.key === 'notifications' || mod.key === 'candidate-notifications';
    const badgeCount = isNotificationItem ? unreadCount : 0;

    return (
      <NavLink
        key={mod.key}
        to={mod.path}
        onClick={() => setMobileOpen(false)}
        title={collapsed && !isMobile ? mod.label : undefined}
        className={({ isActive }) =>
          `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${
            collapsed && !isMobile ? 'justify-center px-2' : ''
          } ${
            isActive
              ? 'bg-indigo-50 text-indigo-700 font-bold shadow-2xs'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
          }`
        }
      >
        <div className="relative shrink-0">
          <ModuleIcon name={mod.icon} className="w-4 h-4 shrink-0" />
          {collapsed && !isMobile && badgeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center">
              {badgeCount > 99 ? '99+' : badgeCount}
            </span>
          )}
        </div>
        {(!collapsed || isMobile) && (
          <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
            <span className="truncate">{mod.label}</span>
            {badgeCount > 0 && (
              <span className="px-1.5 py-0.5 min-w-[20px] text-center rounded-full bg-rose-500 text-white text-[10px] font-extrabold leading-none shrink-0">
                {badgeCount > 99 ? '99+' : badgeCount}
              </span>
            )}
          </div>
        )}
      </NavLink>
    );
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 select-none">
      {/* Brand Header */}
      <div
        className={`h-16 px-4 flex items-center justify-between border-b border-slate-100 shrink-0 ${
          collapsed && !isMobile ? 'justify-center px-2' : ''
        }`}
      >
        <Link
          to={homePath}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 group overflow-hidden"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-indigo-600 flex items-center justify-center text-white shadow-sm shrink-0 group-hover:scale-105 transition-transform">
            <Briefcase className="w-4 h-4" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="font-extrabold text-base text-slate-900 leading-tight tracking-tight truncate">
                {brandConfig.shortName || 'RECRUIT'}
                <span className="text-indigo-600">PRO</span>
              </div>
              <p className="text-[10px] text-slate-400 truncate">
                {portal === 'CANDIDATE' ? 'Cổng Ứng Viên' : 'Hệ thống Tuyển dụng'}
              </p>
            </div>
          )}
        </Link>

        {isMobile && (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Flat Navigation List (No Nested Tuyển dụng Wrapper) */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 text-[13px]">
        {primaryModules.map((mod) => renderNavItem(mod, isMobile))}

        {orgModules.length > 0 && (
          <div className="pt-2 mt-2 border-t border-slate-100 space-y-1">
            {orgModules.map((mod) => renderNavItem(mod, isMobile))}
          </div>
        )}

        {systemModules.length > 0 && (
          <div className="pt-2 mt-2 border-t border-slate-100 space-y-1">
            {systemModules.map((mod) => renderNavItem(mod, isMobile))}
          </div>
        )}

        {/* Public Careers Link */}
        <div className="pt-2 mt-2 border-t border-slate-100">
          <Link
            to={publicLinkPath}
            target={portal === 'ADMIN' ? '_blank' : undefined}
            onClick={() => setMobileOpen(false)}
            title={collapsed && !isMobile ? publicLinkLabel : undefined}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-slate-50 transition-colors text-[12.5px] font-medium ${
              collapsed && !isMobile ? 'justify-center px-2' : ''
            }`}
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            {(!collapsed || isMobile) && <span className="truncate">{publicLinkLabel}</span>}
          </Link>
        </div>
      </nav>

      {/* Sidebar Bottom Controls */}
      <div className="p-3 border-t border-slate-200 space-y-2.5 shrink-0 bg-white">
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            {collapsed ? (
              <ChevronsRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronsLeft className="w-4 h-4" />
                <span>Thu gọn</span>
              </>
            )}
          </button>
        )}

        {(!collapsed || isMobile) && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 text-xs">
            <span className="flex items-center gap-2 font-semibold text-slate-500">
              <span
                className={`w-2 h-2 rounded-full ${
                  isRealtimeConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                }`}
              />
              <span>{isRealtimeConnected ? 'REALTIME LIVE' : 'NGÔN NGỮ'}</span>
            </span>
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold text-[11px]">
              VN
            </span>
          </div>
        )}

        {/* Dark User Profile Card */}
        <div
          className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-900 text-white ${
            collapsed && !isMobile ? 'justify-center' : ''
          }`}
        >
          <Link
            to={profilePath}
            onClick={() => setMobileOpen(false)}
            title="Xem hồ sơ cá nhân"
            className="flex items-center gap-2.5 min-w-0 flex-1 group"
          >
            <div className="w-8 h-8 rounded-xl bg-indigo-500 text-white flex items-center justify-center font-bold text-xs shrink-0">
              {currentUser?.fullName ? currentUser.fullName.charAt(0).toUpperCase() : 'U'}
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0 text-left">
                <p className="text-[10px] text-slate-400 leading-tight">
                  Đăng nhập với ({getRoleDisplayName(currentRole)})
                </p>
                <p className="text-xs font-bold text-white truncate group-hover:text-indigo-300 transition-colors">
                  {currentUser?.fullName || 'Người dùng'}
                </p>
              </div>
            )}
          </Link>

          {(!collapsed || isMobile) && (
            <button
              type="button"
              onClick={handleLogout}
              title="Đăng xuất"
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sticky Vertical Sidebar */}
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 transition-all duration-200 z-30 print:hidden ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Topbar */}
        <header className="lg:hidden sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between print:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-xl"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm text-slate-900">
            {brandConfig.shortName || 'RECRUIT'} <span className="text-indigo-600">PRO</span>
          </span>
          <Link
            to={profilePath}
            className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold"
          >
            {currentUser?.fullName ? currentUser.fullName.charAt(0).toUpperCase() : 'U'}
          </Link>
        </header>

        <main className="flex-1">
          <Outlet />
        </main>

        <div className="print:hidden">
          <Footer />
        </div>
      </div>
    </div>
  );
};

export default PortalSidebarLayout;
