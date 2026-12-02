import React from 'react';
import { 
  LayoutDashboard, 
  Kanban, 
  Briefcase, 
  UserCheck, 
  Calendar, 
  Users, 
  Clock, 
  Building, 
  Building2, 
  ShieldAlert, 
  Settings,
  HelpCircle,
  BarChart3,
  Bell,
  ShieldCheck,
  BadgeCheck,
  CalendarClock,
  FileText,
  Shield,
  Bookmark,
  LucideProps
} from 'lucide-react';

interface ModuleIconProps extends LucideProps {
  name: string;
}

const iconMap: Record<string, React.FC<LucideProps>> = {
  LayoutDashboard,
  Kanban,
  Briefcase,
  UserCheck,
  Calendar,
  Users,
  Clock,
  Building,
  Building2,
  ShieldAlert,
  Settings,
  BarChart3,
  Bell,
  ShieldCheck,
  BadgeCheck,
  CalendarClock,
  FileText,
  Shield,
  Bookmark,
};

export const ModuleIcon: React.FC<ModuleIconProps> = ({ name, ...props }) => {
  const IconComponent = iconMap[name] || HelpCircle;
  return <IconComponent {...props} />;
};

export default ModuleIcon;
