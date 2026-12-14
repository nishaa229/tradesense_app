import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  buildGmailAddress,
  sanitizeMobileDigits,
  validateEmail,
  validateGmailUsername,
  validateMobileNumber,
} from '../../utils/validation';
import {
  TrendingUp,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  Zap,
  X,
  LogIn,
  UserPlus,
  Phone,
  ArrowLeft,
  Bell,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';

interface FieldErrors {
  name?: string;
  email?: string;
  gmailUsername?: string;
  phone?: string;
  password?: string;
}

interface TouchedFields {
  name?: boolean;
  email?: boolean;
  gmailUsername?: boolean;
  phone?: boolean;
  password?: boolean;
}

export const AuthModal: React.FC = () => {
  const {
    user,
    isAuthModalOpen,
    closeAuthModal,
    login,
    registerWithGmail,
    checkGmailAvailability,
    guestLogin,
    switchToPreviousAccount,
  } = useAuth();
  const [tab, setTab] = useState<'LOGIN' | 'REGISTER'>('LOGIN');

  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [gmailUsername, setGmailUsername] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<TouchedFields>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Live Gmail duplicate availability indicator
  const [gmailAvailability, setGmailAvailability] = useState<{
    status: 'idle' | 'checking' | 'available' | 'taken';
    message?: string;
  }>({ status: 'idle' });

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const gmailInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  // Notification permission prompt step after login
  const [showNotificationPrompt, setShowNotificationPrompt] = useState<boolean>(false);

  // Check if we came from switch account in lock screen
  const cameFromLock = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('ts_return_to_lock') === 'true';

  // Live debounced backend availability check for valid Gmail usernames
  useEffect(() => {
    if (!isAuthModalOpen || tab !== 'REGISTER') return;

    const check = validateGmailUsername(gmailUsername);
    if (!check.valid) {
      setGmailAvailability({ status: 'idle' });
      return;
    }

    setGmailAvailability({ status: 'checking' });
    const timer = setTimeout(async () => {
      const res = await checkGmailAvailability(check.username);
      if (!res.valid) {
        setGmailAvailability({ status: 'idle' });
      } else if (!res.available) {
        setGmailAvailability({
          status: 'taken',
          message: res.error || 'This Gmail address is already registered! Please Sign In instead.',
        });
      } else {
        setGmailAvailability({ status: 'available', message: `Available: ${res.email}` });
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [gmailUsername, isAuthModalOpen, tab]);

  if (!isAuthModalOpen) return null;

  const getSingleFieldError = (
    field: keyof FieldErrors,
    val: string,
    mode: 'LOGIN' | 'REGISTER' = tab
  ): string | undefined => {
    if (field === 'name' && mode === 'REGISTER') {
      if (val.trim().length < 2) return 'Please enter your full name (at least 2 characters)';
      return undefined;
    }
    if (field === 'email' && mode === 'LOGIN') {
      const check = validateEmail(val);
      return check.valid ? undefined : check.error || 'Please enter a valid email address (e.g., name@example.com)';
    }
    if (field === 'gmailUsername' && mode === 'REGISTER') {
      const check = validateGmailUsername(val);
      return check.valid ? undefined : check.error || 'Please enter a valid Gmail username';
    }
    if (field === 'phone' && mode === 'REGISTER') {
      const check = validateMobileNumber(val);
      return check.valid ? undefined : check.error || 'Please enter a valid 10-digit mobile number';
    }
    if (field === 'password') {
      if (!val) return 'Password is required';
      if (mode === 'REGISTER' && val.length < 4) return 'Password must be at least 4 characters';
      return undefined;
    }
    return undefined;
  };

  const resetValidationState = () => {
    setFeedback(null);
    setFieldErrors({});
    setTouched({});
    setGmailAvailability({ status: 'idle' });
  };

  const handleFieldBlur = (field: keyof FieldErrors, val: string) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    const err = getSingleFieldError(field, val);
    setFieldErrors(prev => ({ ...prev, [field]: err }));
  };

  const handleNameChange = (val: string) => {
    setName(val);
    setFeedback(null);
    if (touched.name || fieldErrors.name) {
      setFieldErrors(prev => ({ ...prev, name: getSingleFieldError('name', val) }));
    }
  };

  const handleEmailChange = (val: string) => {
    setEmail(val);
    setFeedback(null);
    if (touched.email || fieldErrors.email) {
      setFieldErrors(prev => ({ ...prev, email: getSingleFieldError('email', val) }));
    }
  };

  const handleGmailUsernameChange = (val: string) => {
    setGmailUsername(val);
    setFeedback(null);
    if (val.length > 0 || touched.gmailUsername || fieldErrors.gmailUsername) {
      setTouched(prev => ({ ...prev, gmailUsername: true }));
      setFieldErrors(prev => ({ ...prev, gmailUsername: getSingleFieldError('gmailUsername', val, 'REGISTER') }));
    }
  };

  const handlePhoneChange = (rawVal: string) => {
    const cleanDigits = sanitizeMobileDigits(rawVal);
    const hadNonDigits = /[^\d]/.test(rawVal);
    const exceededLimit = rawVal.replace(/\D/g, '').length > 10;

    setPhone(cleanDigits);
    setFeedback(null);

    if (hadNonDigits && cleanDigits.length < 10) {
      setTouched(prev => ({ ...prev, phone: true }));
      setFieldErrors(prev => ({ ...prev, phone: 'Please enter digits only (10-digit mobile number)' }));
      return;
    }

    if (exceededLimit) {
      setTouched(prev => ({ ...prev, phone: true }));
      const check = validateMobileNumber(cleanDigits);
      setFieldErrors(prev => ({
        ...prev,
        phone: check.valid ? undefined : check.error || 'Mobile number cannot exceed 10 digits',
      }));
      return;
    }

    if (touched.phone || fieldErrors.phone) {
      setFieldErrors(prev => ({ ...prev, phone: getSingleFieldError('phone', cleanDigits) }));
    }
  };

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    setFeedback(null);
    if (touched.password || fieldErrors.password) {
      setFieldErrors(prev => ({ ...prev, password: getSingleFieldError('password', val) }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (tab === 'LOGIN') {
      const emailErr = getSingleFieldError('email', email, 'LOGIN');
      const passErr = getSingleFieldError('password', password, 'LOGIN');
      const nextErrors: FieldErrors = { email: emailErr, password: passErr };

      setTouched(prev => ({ ...prev, email: true, password: true }));
      setFieldErrors(nextErrors);

      if (emailErr) {
        emailInputRef.current?.focus();
        return;
      }
      if (passErr) {
        passwordInputRef.current?.focus();
        return;
      }

      setIsSubmitting(true);
      try {
        const cleanEmail = email.trim().toLowerCase();
        const res = await login(cleanEmail, password, phone, name);
        if (!res.success) {
          setFeedback({ type: 'error', message: res.message });
        } else {
          resetValidationState();
          sessionStorage.removeItem('ts_return_to_lock');
          setShowNotificationPrompt(true);
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Create Account: validate inputs directly and create/open account without OTP
    const nameErr = getSingleFieldError('name', name, 'REGISTER');
    const gmailErr = getSingleFieldError('gmailUsername', gmailUsername, 'REGISTER');
    const phoneErr = getSingleFieldError('phone', phone, 'REGISTER');
    const passErr = getSingleFieldError('password', password, 'REGISTER');

    const nextErrors: FieldErrors = {
      name: nameErr,
      gmailUsername: gmailErr,
      phone: phoneErr,
      password: passErr,
    };

    setTouched({ name: true, gmailUsername: true, phone: true, password: true });
    setFieldErrors(nextErrors);

    if (nameErr) {
      nameInputRef.current?.focus();
      return;
    }
    if (gmailErr) {
      gmailInputRef.current?.focus();
      return;
    }
    if (gmailAvailability.status === 'taken') {
      setFieldErrors(prev => ({ ...prev, gmailUsername: gmailAvailability.message }));
      gmailInputRef.current?.focus();
      return;
    }
    if (phoneErr) {
      phoneInputRef.current?.focus();
      return;
    }
    if (passErr) {
      passwordInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await registerWithGmail({
        name: name.trim(),
        username: gmailUsername.trim(),
        phone,
        password,
      });

      if (!res.success) {
        setFeedback({ type: 'error', message: res.message });
        if (res.field === 'username' || res.field === 'email') {
          setFieldErrors(prev => ({ ...prev, gmailUsername: res.message }));
          gmailInputRef.current?.focus();
        } else if (res.field === 'phone') {
          setFieldErrors(prev => ({ ...prev, phone: res.message }));
          phoneInputRef.current?.focus();
        } else if (res.field === 'name') {
          setFieldErrors(prev => ({ ...prev, name: res.message }));
          nameInputRef.current?.focus();
        }
        return;
      }

      resetValidationState();
      sessionStorage.removeItem('ts_return_to_lock');
      closeAuthModal();
    } finally {
      setIsSubmitting(false);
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
    <div className="ts-card rounded-3xl max-w-md w-full p-6 shadow-2xl relative overflow-hidden ts-enter">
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
                  resetValidationState();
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
                  resetValidationState();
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

            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {tab === 'REGISTER' && (
                <div>
                  <label className="text-xs text-[var(--ts-text-secondary)] block mb-1 font-medium">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={nameInputRef}
                      type="text"
                      placeholder="e.g. Nisha Parmar"
                      value={name}
                      onChange={e => handleNameChange(e.target.value)}
                      onBlur={() => handleFieldBlur('name', name)}
                      aria-invalid={!!fieldErrors.name}
                      style={
                        fieldErrors.name
                          ? { borderColor: 'var(--ts-loss)', boxShadow: '0 0 0 2px var(--ts-loss-bg)' }
                          : undefined
                      }
                      className="w-full ts-input rounded-2xl pl-10 pr-3 py-2.5 text-xs"
                    />
                  </div>
                  {fieldErrors.name && (
                    <p
                      className="mt-1.5 text-[11px] font-medium flex items-center gap-1.5"
                      style={{ color: 'var(--ts-loss)' }}
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldErrors.name}</span>
                    </p>
                  )}
                </div>
              )}

              {tab === 'LOGIN' ? (
                <div>
                  <label className="text-xs text-[var(--ts-text-secondary)] block mb-1 font-medium">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={emailInputRef}
                      type="email"
                      placeholder="trader@example.com"
                      value={email}
                      onChange={e => handleEmailChange(e.target.value)}
                      onBlur={() => handleFieldBlur('email', email)}
                      aria-invalid={!!fieldErrors.email}
                      style={
                        fieldErrors.email
                          ? { borderColor: 'var(--ts-loss)', boxShadow: '0 0 0 2px var(--ts-loss-bg)' }
                          : undefined
                      }
                      className="w-full ts-input rounded-2xl pl-10 pr-3 py-2.5 text-xs"
                    />
                  </div>
                  {fieldErrors.email && (
                    <p
                      className="mt-1.5 text-[11px] font-medium flex items-center gap-1.5"
                      style={{ color: 'var(--ts-loss)' }}
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldErrors.email}</span>
                    </p>
                  )}
                </div>
              ) : (
                /* Google-style Fixed @gmail.com Username Input (no length limit) */
                <div>
                  <label className="text-xs text-[var(--ts-text-secondary)] block mb-1 font-medium">
                    Gmail Username
                  </label>
                  <div
                    className="ts-input rounded-2xl flex items-stretch overflow-hidden transition-all focus-within:ring-2 focus-within:ring-[var(--ts-pill-active-bg)]/25"
                    style={
                      fieldErrors.gmailUsername || gmailAvailability.status === 'taken'
                        ? { borderColor: 'var(--ts-loss)', boxShadow: '0 0 0 2px var(--ts-loss-bg)' }
                        : gmailAvailability.status === 'available'
                        ? { borderColor: 'var(--ts-profit)' }
                        : undefined
                    }
                  >
                    <div className="flex items-center pl-3.5 pr-1 text-[var(--ts-text-muted)] shrink-0">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      ref={gmailInputRef}
                      type="text"
                      autoComplete="username"
                      placeholder="username"
                      value={gmailUsername}
                      onChange={e => handleGmailUsernameChange(e.target.value)}
                      onBlur={() => handleFieldBlur('gmailUsername', gmailUsername)}
                      aria-label="Gmail username"
                      aria-invalid={!!fieldErrors.gmailUsername || gmailAvailability.status === 'taken'}
                      className="flex-1 min-w-0 bg-transparent border-0 outline-none px-2 py-2.5 text-xs font-mono text-[var(--ts-text-primary)] placeholder:text-[var(--ts-text-muted)]"
                    />
                    <span
                      aria-hidden="true"
                      className="flex items-center px-3 py-2.5 text-xs font-mono font-semibold text-[var(--ts-text-secondary)] bg-[var(--ts-bg-surface-muted)] border-l border-[var(--ts-border-subtle)] select-none shrink-0"
                    >
                      @gmail.com
                    </span>
                  </div>

                  {fieldErrors.gmailUsername ? (
                    <p
                      className="mt-1.5 text-[11px] font-medium flex items-center gap-1.5"
                      style={{ color: 'var(--ts-loss)' }}
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldErrors.gmailUsername}</span>
                    </p>
                  ) : gmailAvailability.status === 'taken' ? (
                    <p
                      className="mt-1.5 text-[11px] font-medium flex items-center gap-1.5"
                      style={{ color: 'var(--ts-loss)' }}
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{gmailAvailability.message}</span>
                    </p>
                  ) : gmailAvailability.status === 'checking' ? (
                    <p className="mt-1.5 text-[11px] text-[var(--ts-text-secondary)] flex items-center gap-1.5 font-mono">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Checking {buildGmailAddress(gmailUsername)}...</span>
                    </p>
                  ) : gmailAvailability.status === 'available' ? (
                    <p
                      className="mt-1.5 text-[11px] font-medium flex items-center gap-1.5 font-mono"
                      style={{ color: 'var(--ts-profit)' }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{gmailAvailability.message}</span>
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[10px] text-[var(--ts-text-muted)]">
                      Letters (a–z, A–Z), numbers (0–9), and full stops (.)
                    </p>
                  )}
                </div>
              )}

              {tab === 'REGISTER' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-[var(--ts-text-secondary)] font-medium">
                      Mobile Number
                    </label>
                    <span
                      className="text-[10px] font-mono font-semibold"
                      style={{
                        color: phone.length === 10 && !fieldErrors.phone ? 'var(--ts-profit)' : 'var(--ts-text-muted)',
                      }}
                    >
                      {phone.length}/10 digits
                    </span>
                  </div>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <span className="text-[11px] font-mono font-bold text-[var(--ts-text-secondary)] absolute left-9 top-1/2 -translate-y-1/2 select-none">
                      +91
                    </span>
                    <input
                      ref={phoneInputRef}
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="9876543210"
                      value={phone}
                      onChange={e => handlePhoneChange(e.target.value)}
                      onBlur={() => handleFieldBlur('phone', phone)}
                      aria-invalid={!!fieldErrors.phone}
                      style={
                        fieldErrors.phone
                          ? { borderColor: 'var(--ts-loss)', boxShadow: '0 0 0 2px var(--ts-loss-bg)' }
                          : undefined
                      }
                      className="w-full ts-input rounded-2xl pl-[68px] pr-3 py-2.5 text-xs font-mono tracking-wider"
                    />
                  </div>
                  {fieldErrors.phone && (
                    <p
                      className="mt-1.5 text-[11px] font-medium flex items-center gap-1.5"
                      style={{ color: 'var(--ts-loss)' }}
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldErrors.phone}</span>
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="text-xs text-[var(--ts-text-secondary)] block mb-1 font-medium">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--ts-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={passwordInputRef}
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => handlePasswordChange(e.target.value)}
                    onBlur={() => handleFieldBlur('password', password)}
                    aria-invalid={!!fieldErrors.password}
                    style={
                      fieldErrors.password
                        ? { borderColor: 'var(--ts-loss)', boxShadow: '0 0 0 2px var(--ts-loss-bg)' }
                        : undefined
                    }
                    className="w-full ts-input rounded-2xl pl-10 pr-10 py-2.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p
                    className="mt-1.5 text-[11px] font-medium flex items-center gap-1.5"
                    style={{ color: 'var(--ts-loss)' }}
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{fieldErrors.password}</span>
                  </p>
                )}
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
                disabled={
                  isSubmitting ||
                  (tab === 'REGISTER' &&
                    (!!fieldErrors.gmailUsername || !!fieldErrors.phone || gmailAvailability.status === 'taken'))
                }
                className="w-full py-3 rounded-full ts-btn-primary disabled:opacity-50 disabled:cursor-not-allowed font-bold text-xs md:text-sm tracking-wide transition-opacity flex items-center justify-center gap-2"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {tab === 'LOGIN' ? 'Sign In to Terminal' : 'Create Trading Account'}
                </span>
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
  );
};
