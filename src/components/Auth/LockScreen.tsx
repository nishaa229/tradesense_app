import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Lock, Unlock, Eye, EyeOff, KeyRound, CheckCircle2, ArrowLeft } from 'lucide-react';

export const LockScreen: React.FC = () => {
  const { user, isLocked, unlockApp, logout, resetPassword } = useAuth();
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Forgot password mode state
  const [isForgotPassword, setIsForgotPassword] = useState<boolean>(false);
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);

  if (!isLocked || !user) return null;

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      const res = unlockApp(password);
      if (!res.success) {
        setErrorMsg(res.message);
      }
      setIsSubmitting(false);
    }, 250);
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!newPassword || !confirmPassword) {
      setErrorMsg('Please fill in both password fields.');
      return;
    }
    if (newPassword.length < 4) {
      setErrorMsg('New password must be at least 4 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match! Please verify.');
      return;
    }

    const res = resetPassword(user.email, newPassword);
    if (res.success) {
      setSuccessMsg('Password updated successfully! Enter it below to unlock.');
      setIsForgotPassword(false);
      setPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
    } else {
      setErrorMsg(res.message);
    }
  };

  return (
    <div className="fixed inset-0 bg-[var(--ts-bg-canvas)] z-50 flex items-center justify-center p-4 ts-enter">
      <div className="ts-card rounded-3xl max-w-sm w-full p-7 shadow-2xl text-center space-y-5">
        <div className="relative w-20 h-20 mx-auto">
          <div className="w-full h-full rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center text-2xl font-bold shadow-md">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div
            className="absolute bottom-0 right-0 p-1.5 rounded-full border-2 border-[var(--ts-bg-surface)]"
            style={{ backgroundColor: 'var(--ts-profit)', color: '#FFFFFF' }}
          >
            <Lock className="w-3.5 h-3.5" />
          </div>
        </div>

        <div>
          <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-[var(--ts-text-secondary)] bg-[var(--ts-pill-bg)] px-3 py-1 rounded-full">
            Terminal Locked
          </span>
          <h2 className="text-xl font-extrabold text-[var(--ts-text-primary)] mt-2.5 tracking-tight">
            Welcome back, {user.name}
          </h2>
          <p className="text-xs text-[var(--ts-text-secondary)] mt-0.5 font-mono">{user.email}</p>
        </div>

        {errorMsg && (
          <div
            className="p-2.5 rounded-2xl border text-xs"
            style={{
              backgroundColor: 'var(--ts-loss-bg)',
              borderColor: 'var(--ts-loss-border)',
              color: 'var(--ts-loss)',
            }}
          >
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div
            className="p-2.5 rounded-2xl border text-xs flex items-center justify-center gap-1.5"
            style={{
              backgroundColor: 'var(--ts-profit-bg)',
              borderColor: 'var(--ts-profit-border)',
              color: 'var(--ts-profit)',
            }}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {!isForgotPassword ? (
          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="text-left">
              <label className="text-xs text-[var(--ts-text-secondary)] block mb-1.5 font-medium">
                Enter Password to Unlock
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter password..."
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    setErrorMsg('');
                  }}
                  autoFocus
                  className="w-full ts-input rounded-2xl pl-10 pr-10 py-3 text-xs md:text-sm font-mono tracking-wider"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="text-[11px] mt-1.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotPassword(true);
                    setErrorMsg('');
                    setSuccessMsg('');
                  }}
                  className="text-[var(--ts-text-primary)] hover:underline font-semibold"
                >
                  Forgot Password?
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-full ts-btn-primary font-bold text-xs md:text-sm flex items-center justify-center gap-2"
            >
              <Unlock className="w-4 h-4" />
              <span>{isSubmitting ? 'Verifying...' : 'Unlock Terminal'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-3.5 text-left">
            <div className="p-2.5 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] text-xs text-[var(--ts-text-primary)] flex items-center gap-2">
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>Set a new password for your account</span>
            </div>

            <div>
              <label className="text-xs text-[var(--ts-text-secondary)] block mb-1 font-medium">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="Min 4 characters"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className="w-full ts-input rounded-2xl pl-9 pr-9 py-2.5 text-xs font-mono"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ts-text-secondary)]"
                >
                  {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs text-[var(--ts-text-secondary)] block mb-1 font-medium">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="Re-type password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="w-full ts-input rounded-2xl pl-9 pr-3 py-2.5 text-xs font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-full ts-btn-primary font-bold text-xs tracking-wide"
            >
              Save New Password
            </button>

            <button
              type="button"
              onClick={() => {
                setIsForgotPassword(false);
                setErrorMsg('');
              }}
              className="w-full py-2 text-xs text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)] flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Enter Password</span>
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-[var(--ts-border-subtle)] flex items-center justify-between text-xs">
          <span className="text-[var(--ts-text-secondary)]">Not {user.name}?</span>
          <button
            onClick={() => logout(true)}
            className="text-[var(--ts-text-primary)] hover:underline font-bold"
          >
            Switch Account
          </button>
        </div>
      </div>
    </div>
  );
};
