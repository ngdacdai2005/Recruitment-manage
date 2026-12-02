import React, { useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { appConfig } from '@/config/app.config';
import { authApi } from '@/api';

interface LoginFormProps {
  onSwitchToRegister?: () => void;
}

const getSafeRedirect = (raw: string | null): string | null => {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null;
  return raw;
};

export const LoginForm: React.FC<LoginFormProps> = ({ onSwitchToRegister }) => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const loggedUser = await login(email, password);
      if (loggedUser) {
        const redirect = getSafeRedirect(searchParams.get('redirect'));
        if (redirect) {
          navigate(redirect, { replace: true });
        } else if (loggedUser.portalType === 'CANDIDATE' || loggedUser.role === 'ROLE_CANDIDATE') {
          navigate(appConfig.routes.candidate.dashboard);
        } else {
          navigate(appConfig.routes.admin.dashboard);
        }
      } else {
        setError('Email hoặc mật khẩu không chính xác.');
      }
    } catch (err: any) {
      setError(err.message || 'Lỗi xác thực');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authApi.forgotPassword(forgotEmail.trim());
      setForgotSent(true);
    } catch (err: any) {
      setError(err?.message || 'Không thể gửi yêu cầu đặt lại mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  if (forgotMode) {
    return (
      <form onSubmit={handleForgotSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {forgotSent ? (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Đã gửi hướng dẫn đặt lại mật khẩu</span>
            </div>
            <p className="leading-relaxed">
              Nếu email <strong>{forgotEmail}</strong> tồn tại trong hệ thống, liên kết đặt lại mật khẩu (hiệu lực 15 phút) đã được gửi qua email.
            </p>
          </div>
        ) : (
          <>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email tài khoản đã đăng ký
              </label>
              <Input
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="email@example.com"
                required
              />
            </div>

            <Button type="submit" disabled={loading} className="w-full justify-center">
              {loading ? 'Đang gửi...' : 'Gửi liên kết đặt lại mật khẩu'}
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </>
        )}

        <button
          type="button"
          onClick={() => {
            setForgotMode(false);
            setForgotSent(false);
            setError(null);
          }}
          className="w-full text-center text-xs font-semibold text-indigo-600 hover:text-indigo-800"
        >
          ← Quay lại đăng nhập
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleLogin} className="space-y-4">
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@example.com"
          required
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-semibold text-slate-700">Mật khẩu</label>
          <button
            type="button"
            onClick={() => {
              setForgotMode(true);
              setForgotEmail(email);
              setError(null);
            }}
            className="text-[11px] font-semibold text-indigo-600 hover:underline"
          >
            Quên mật khẩu?
          </button>
        </div>
        <Input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          required
        />
      </div>

      <Button type="submit" disabled={loading} className="w-full justify-center">
        {loading ? 'Đang xác thực...' : 'Đăng nhập'}
        <ArrowRight className="w-4 h-4 ml-2" />
      </Button>

      {/* Quick Test Accounts */}
      <div className="pt-2 border-t border-slate-100">
        <div className="text-[11px] font-semibold text-slate-400 mb-2 text-center uppercase tracking-wider">
          Chọn tài khoản thử nghiệm nhanh
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => { setEmail('admin@recruitment.com'); setPassword('password123'); }}
            className="p-2 rounded-xl bg-slate-50 hover:bg-indigo-50/50 hover:border-indigo-200 text-slate-700 text-left border border-slate-200 transition-all"
          >
            <span className="font-bold block text-indigo-700">👑 Admin</span>
            <span className="text-[10px] text-slate-400 truncate block">admin@recruitment.com</span>
          </button>
          <button
            type="button"
            onClick={() => { setEmail('hr@recruitment.com'); setPassword('password123'); }}
            className="p-2 rounded-xl bg-slate-50 hover:bg-violet-50/50 hover:border-violet-200 text-slate-700 text-left border border-slate-200 transition-all"
          >
            <span className="font-bold block text-violet-700">💼 HR</span>
            <span className="text-[10px] text-slate-400 truncate block">hr@recruitment.com</span>
          </button>
          <button
            type="button"
            onClick={() => { setEmail('leader@recruitment.com'); setPassword('password123'); }}
            className="p-2 rounded-xl bg-slate-50 hover:bg-emerald-50/50 hover:border-emerald-200 text-slate-700 text-left border border-slate-200 transition-all"
          >
            <span className="font-bold block text-emerald-700">🎯 Leader Phỏng vấn</span>
            <span className="text-[10px] text-slate-400 truncate block">leader@recruitment.com</span>
          </button>
          <button
            type="button"
            onClick={() => { setEmail('candidate@example.com'); setPassword('password123'); }}
            className="p-2 rounded-xl bg-slate-50 hover:bg-amber-50/50 hover:border-amber-200 text-slate-700 text-left border border-slate-200 transition-all"
          >
            <span className="font-bold block text-amber-700">👤 Ứng viên</span>
            <span className="text-[10px] text-slate-400 truncate block">candidate@example.com</span>
          </button>
        </div>
      </div>

      {onSwitchToRegister && (
        <p className="text-center text-xs text-slate-500 pt-1">
          Chưa có tài khoản ứng viên?{' '}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="font-bold text-indigo-600 hover:text-indigo-800 transition-colors"
          >
            Đăng ký ngay
          </button>
        </p>
      )}
    </form>
  );
};
