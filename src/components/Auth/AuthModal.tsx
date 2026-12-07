import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { TrendingUp, Mail, Lock, User, Eye, EyeOff, ShieldCheck, Zap, X, LogIn, UserPlus, Phone, ArrowLeft, Bell } from 'lucide-react';

export const AuthModal: React.FC = () => {
  const { user, isAuthModalOpen, closeAuthModal, login, register, guestLogin, switchToPreviousAccount } = useAuth();
  const [tab, setTab] = useState<'LOGIN' | 'REGISTER'>('LOGIN');

  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  // Notification permission prompt step after login
  const [showNotificationPrompt, setShowNotificationPrompt] = useState<boolean>(false);

  // Check if we came from switch account in lock screen
  const cameFromLock = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('ts_return_to_lock') === 'true';

  if (!isAuthModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (tab === 'LOGIN') {
      const res = login(email, password, phone, name);
      if (!res.success) {
        setFeedback({ type: 'error', message: res.message });
      } else {
        sessionStorage.removeItem('ts_return_to_lock');
        setShowNotificationPrompt(true);
      }
    } else {
      const res = register(name, email, password, phone);
      if (!res.success) {
        setFeedback({ type: 'error', message: res.message });
      } else {
        sessionStorage.removeItem('ts_return_to_lock');
        setShowNotificationPrompt(true);
      }
    }
  };

  const handleGuestEntry = () => {
    guestLogin();
    sessionStorage.removeItem('ts_return_to_lock');
    setShowNotificationPrompt(true);
  };

  const handleNotificationChoice = (allow: boolean) => {
    if (allow) {
      if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
        Notification.requestPermission().catch(() => {});
      }
    }
    setShowNotificationPrompt(false);
    closeAuthModal();
  };

  const handleBackToLock = () => {
    sessionStorage.removeItem('ts_return_to_lock');
    switchToPreviousAccount();
  };

  return (
    <div className="fixed inset-0 bg-black/55 backdrop-blur-md z-50 flex items-center justify-center p-4 ts-enter">
      <div className="ts-card rounded-3xl max-w-md w-full p-6 shadow-2xl relative overflow-hidden">
        {user && !showNotificationPrompt && (
          <button
            onClick={closeAuthModal}
            className="absolute top-4 right-4 w-8 h-8 rounded-full ts-btn-secondary flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {showNotificationPrompt ? (
          <div className="text-center py-4 space-y-5 ts-enter">
            <div className="w-16 h-16 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center mx-auto shadow-md">
              <Bell className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-[var(--ts-text-primary)]">
                Enable Market &amp; Trading Alerts?
              </h3>
              <p className="text-xs text-[var(--ts-text-secondary)] mt-2 max-w-xs mx-auto">
                Allow notifications to receive real-time price alerts, order execution updates, and overtrading warnings.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleNotificationChoice(false)}
                className="flex-1 py-2.5 rounded-full ts-btn-secondary font-semibold text-xs"
              >
                Don&apos;t Allow
              </button>
              <button
                type="button"
                onClick={() => handleNotificationChoice(true)}
                className="flex-1 py-2.5 rounded-full ts-btn-primary font-bold text-xs"
              >
                Allow Notifications
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="text-center mb-5">
              {cameFromLock && (
                <div className="mb-4">
                  <button
                    type="button"
                    onClick={handleBackToLock}
                    className="w-full py-2 px-3 rounded-full ts-btn-secondary text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Enter Password</span>
                  </button>
                </div>
              )}

              <div className="w-12 h-12 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] mx-auto mb-3 flex items-center justify-center shadow-sm">
                <TrendingUp className="w-5 h-5 stroke-[2.5]" />
              </div>
              <h2 className="text-xl font-extrabold text-[var(--ts-text-primary)] tracking-tight">
                TradeSense Pro
              </h2>
              <p className="text-xs text-[var(--ts-text-secondary)] mt-1">
                AI Paper Trading &amp; Psychology Terminal
              </p>
            </div>

            {/* Tab Switcher */}
            <div className="grid grid-cols-2 p-1 bg-[var(--ts-pill-bg)] rounded-full mb-5">
              <button
                type="button"
                onClick={() => {
                  setTab('LOGIN');
                  setFeedback(null);
                }}
                className={`py-2 rounded-full text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  tab === 'LOGIN'
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('REGISTER');
                  setFeedback(null);
                }}
                className={`py-2 rounded-full text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  tab === 'REGISTER'
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {tab === 'REGISTER' && (
                <div>
                  <label className="text-xs text-[var(--ts-text-secondary)] block mb-1 font-medium">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="e.g. Nisha Parmar"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      className="w-full ts-input rounded-2xl pl-10 pr-3 py-2.5 text-xs"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs text-[var(--ts-text-secondary)] block mb-1 font-medium">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    placeholder="trader@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full ts-input rounded-2xl pl-10 pr-3 py-2.5 text-xs"
                    required
                  />
                </div>
              </div>

              {tab === 'REGISTER' && (
                <div>
                  <label className="text-xs text-[var(--ts-text-secondary)] block mb-1 font-medium">
                    Mobile Number <span className="opacity-65 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      className="w-full ts-input rounded-2xl pl-10 pr-3 py-2.5 text-xs font-mono"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs text-[var(--ts-text-secondary)] block mb-1 font-medium">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full ts-input rounded-2xl pl-10 pr-10 py-2.5 text-xs font-mono"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {feedback && (
                <div
                  className="p-3 rounded-2xl text-xs border"
                  style={{
                    backgroundColor: feedback.type === 'error' ? 'var(--ts-loss-bg)' : 'var(--ts-profit-bg)',
                    borderColor: feedback.type === 'error' ? 'var(--ts-loss-border)' : 'var(--ts-profit-border)',
                    color: feedback.type === 'error' ? 'var(--ts-loss)' : 'var(--ts-profit)',
                  }}
                >
                  {feedback.message}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 rounded-full ts-btn-primary font-bold text-xs md:text-sm tracking-wide"
              >
                {tab === 'LOGIN' ? 'Sign In to Terminal' : 'Create Trading Account'}
              </button>
            </form>

            {cameFromLock && (
              <div className="mt-3 text-center">
                <button
                  type="button"
                  onClick={handleBackToLock}
                  className="w-full py-2 rounded-full ts-btn-secondary text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Enter Password</span>
                </button>
              </div>
            )}

            <div className="relative my-3.5 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[var(--ts-border-subtle)]" />
              </div>
              <span className="relative bg-[var(--ts-bg-surface)] px-3 text-[11px] text-[var(--ts-text-muted)] font-medium">
                OR
              </span>
            </div>

            <button
              type="button"
              onClick={handleGuestEntry}
              className="w-full py-2.5 rounded-full ts-btn-secondary font-bold text-xs flex items-center justify-center gap-2"
            >
              <Zap className="w-4 h-4" style={{ color: 'var(--ts-profit)' }} />
              <span>Instant Demo Mode (₹1,00,000 Virtual Capital)</span>
            </button>

            <div className="mt-3.5 flex items-center justify-center gap-1.5 text-[11px] text-[var(--ts-text-secondary)]">
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--ts-profit)' }} />
              <span>100% Risk-Free Paper Trading Environment</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
