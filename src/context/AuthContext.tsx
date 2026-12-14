import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { UserProfile } from '../types';
import { validateEmail, validateGmailUsername, validateMobileNumber } from '../utils/validation';
import {
  apiCheckGmailAvailability,
  apiGetMe,
  apiLogin,
  apiRegisterAccount,
  apiResetPassword,
  apiSendRegistrationOtp,
  apiUpdateNotifications,
  apiVerifyRegistrationOtp,
  GmailCheckResponse,
  RegisterApiResponse,
  SendOtpResponse,
  VerifyOtpResponse,
} from '../services/authApi';

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLocked: boolean;
  login: (email: string, pass: string, phone?: string, name?: string) => Promise<{ success: boolean; message: string }>;
  register: (name: string, email: string, pass: string, phone?: string) => { success: boolean; message: string };
  registerWithGmail: (payload: { name: string; username: string; phone: string; password: string }) => Promise<RegisterApiResponse>;
  checkGmailAvailability: (username: string) => Promise<GmailCheckResponse>;
  requestGmailOtp: (payload: { name: string; username: string; phone: string; password: string }) => Promise<SendOtpResponse>;
  verifyGmailOtp: (payload: { email: string; otp: string; password: string }) => Promise<VerifyOtpResponse>;
  resetPassword: (email: string, newPass: string) => { success: boolean; message: string };
  toggleNotifications: (enabled?: boolean) => boolean;
  guestLogin: () => void;
  logout: (fromSwitchAccount?: boolean | React.MouseEvent) => void;
  lockApp: () => void;
  unlockApp: (pass: string) => { success: boolean; message: string };
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  switchToPreviousAccount: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface StoredAccount {
  user: UserProfile;
  pass: string;
}

const TOKEN_STORAGE_KEY = 'ts_auth_token';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Offline cache of previously authenticated local accounts (no hardcoded dummy users)
  const [registeredAccounts, setRegisteredAccounts] = useState<StoredAccount[]>(() => {
    const saved = localStorage.getItem('ts_registered_accounts');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    return [];
  });

  const [user, setUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('ts_user_profile');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  // App lock state: if a user was previously logged in and opens the app, lock screen asks for password
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const hasUser = localStorage.getItem('ts_user_profile');
    const wasUnlockedInSession = sessionStorage.getItem('ts_unlocked_session');
    return !!hasUser && wasUnlockedInSession !== 'true';
  });

  const [savedPassword, setSavedPassword] = useState<string>(() => {
    return localStorage.getItem('ts_user_password') || '';
  });

  // If no active user session exists on startup, open clean Auth Modal (Sign In / Create Account)
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(() => {
    return !localStorage.getItem('ts_user_profile');
  });

  useEffect(() => {
    if (user) {
      localStorage.setItem('ts_user_profile', JSON.stringify(user));
    } else {
      localStorage.removeItem('ts_user_profile');
      sessionStorage.removeItem('ts_unlocked_session');
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem('ts_registered_accounts', JSON.stringify(registeredAccounts));
  }, [registeredAccounts]);

  // Verify persisted Bearer session with MongoDB backend on mount via GET /api/auth/me
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) return;

    let cancelled = false;
    (async () => {
      const me = await apiGetMe(token);
      if (cancelled || !me.backendReachable) return;

      if (me.success && me.user) {
        setUser(me.user);
      } else if (me.status === 401 || me.status === 404) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setUser(null);
        setIsLocked(false);
        setIsAuthModalOpen(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const purgeFreshAccountKeys = (accountId: string) => {
    ['ts_cash_balance', 'ts_positions', 'ts_order_history', 'ts_reset_count'].forEach(k =>
      localStorage.removeItem(k)
    );
    localStorage.removeItem(`ts_acct_${accountId}_trading`);
    localStorage.removeItem(`ts_acct_${accountId}_sentinel`);
    localStorage.removeItem(`ts_acct_${accountId}_chat`);
  };

  const login = async (email: string, pass: string, phone?: string, _name?: string) => {
    const emailCheck = validateEmail(email || '');
    if (!emailCheck.valid) {
      return { success: false, message: emailCheck.error || 'Please enter a valid email address.' };
    }
    if (!pass) {
      return { success: false, message: 'Please enter both email and password.' };
    }

    const cleanEmail = emailCheck.normalized;
    const cleanPhone = phone?.replace(/\D/g, '') || '';

    // 1. Authoritative backend login verification (preserves existing non-Gmail & new Gmail accounts)
    const apiRes = await apiLogin({ email: cleanEmail, password: pass, phone: cleanPhone || undefined });
    if (apiRes.backendReachable) {
      if (!apiRes.success || !apiRes.user) {
        return { success: false, message: apiRes.message };
      }

      const verifiedUser = apiRes.user;
      setRegisteredAccounts(prev => {
        const exists = prev.some(acc => acc.user.email.toLowerCase() === verifiedUser.email.toLowerCase());
        if (exists) {
          return prev.map(acc =>
            acc.user.email.toLowerCase() === verifiedUser.email.toLowerCase()
              ? { user: verifiedUser, pass }
              : acc
          );
        }
        return [...prev, { user: verifiedUser, pass }];
      });

      setUser(verifiedUser);
      if (apiRes.token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, apiRes.token);
      }
      setSavedPassword(pass);
      localStorage.setItem('ts_user_password', pass);
      sessionStorage.setItem('ts_unlocked_session', 'true');
      setIsLocked(false);
      return { success: true, message: apiRes.message };
    }

    // 2. Static offline fallback (only if Vite/Node backend server is absent)
    const account = registeredAccounts.find(acc => acc.user.email.toLowerCase() === cleanEmail);
    if (!account) {
      return {
        success: false,
        message: 'Account not found with this email. Please check credentials or Create Account.'
      };
    }
    if (account.pass !== pass) {
      return {
        success: false,
        message: 'Incorrect password! Please re-check your password.'
      };
    }
    if (cleanPhone && account.user.phone && account.user.phone !== cleanPhone) {
      return {
        success: false,
        message: 'Mobile number does not match registered account details.'
      };
    }

    setUser(account.user);
    setSavedPassword(account.pass);
    localStorage.setItem('ts_user_password', account.pass);
    sessionStorage.setItem('ts_unlocked_session', 'true');
    setIsLocked(false);
    return { success: true, message: `Welcome back, ${account.user.name}!` };
  };

  const checkGmailAvailability = async (username: string): Promise<GmailCheckResponse> => {
    const localCheck = validateGmailUsername(username);
    if (!localCheck.valid) {
      return { valid: false, available: false, email: localCheck.email, error: localCheck.error };
    }

    const remoteCheck = await apiCheckGmailAvailability(localCheck.username);
    if (remoteCheck) {
      return remoteCheck;
    }

    const existsLocally = registeredAccounts.some(
      acc => acc.user.email.toLowerCase() === localCheck.email.toLowerCase()
    );
    return existsLocally
      ? {
          valid: true,
          available: false,
          email: localCheck.email,
          error: 'This Gmail address is already registered! Please Sign In instead.',
        }
      : { valid: true, available: true, email: localCheck.email, error: null };
  };

  const registerWithGmail = async (payload: {
    name: string;
    username: string;
    phone: string;
    password: string;
  }): Promise<RegisterApiResponse> => {
    const cleanName = payload.name.trim();
    if (cleanName.length < 2) {
      return { success: false, field: 'name', message: 'Please enter your full name (at least 2 characters).' };
    }

    const gmailCheck = validateGmailUsername(payload.username);
    if (!gmailCheck.valid) {
      return { success: false, field: 'username', message: gmailCheck.error || 'Invalid Gmail username.' };
    }

    const mobileCheck = validateMobileNumber(payload.phone);
    if (!mobileCheck.valid) {
      return { success: false, field: 'phone', message: mobileCheck.error || 'Invalid 10-digit mobile number.' };
    }

    if (!payload.password || payload.password.length < 4) {
      return { success: false, field: 'password', message: 'Password must be at least 4 characters.' };
    }

    const apiRes = await apiRegisterAccount({
      name: cleanName,
      username: gmailCheck.username,
      phone: mobileCheck.normalized,
      password: payload.password,
    });

    if (apiRes.backendReachable) {
      if (!apiRes.success || !apiRes.user) {
        return apiRes;
      }

      const createdUser: UserProfile = { ...apiRes.user, emailVerified: true };
      purgeFreshAccountKeys(createdUser.id);
      setRegisteredAccounts(prev => {
        const filtered = prev.filter(acc => acc.user.email.toLowerCase() !== createdUser.email.toLowerCase());
        return [...filtered, { user: createdUser, pass: payload.password }];
      });
      setUser(createdUser);
      if (apiRes.token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, apiRes.token);
      }
      setSavedPassword(payload.password);
      localStorage.setItem('ts_user_password', payload.password);
      sessionStorage.setItem('ts_unlocked_session', 'true');
      setIsLocked(false);
      return apiRes;
    }

    // Fallback when backend server is absent (e.g. static bundle)
    const fallbackRes = register(cleanName, gmailCheck.email, payload.password, mobileCheck.normalized);
    if (!fallbackRes.success) {
      return {
        success: false,
        field: fallbackRes.message.toLowerCase().includes('email')
          ? 'username'
          : fallbackRes.message.toLowerCase().includes('mobile')
          ? 'phone'
          : fallbackRes.message.toLowerCase().includes('name')
          ? 'name'
          : undefined,
        message: fallbackRes.message,
      };
    }

    return { success: true, message: fallbackRes.message };
  };

  const requestGmailOtp = async (payload: {
    name: string;
    username: string;
    phone: string;
    password: string;
  }): Promise<SendOtpResponse> => {
    const cleanName = payload.name.trim();
    if (cleanName.length < 2) {
      return { success: false, field: 'name', message: 'Please enter your full name (at least 2 characters).' };
    }
    const gmailCheck = validateGmailUsername(payload.username);
    if (!gmailCheck.valid) {
      return { success: false, field: 'username', message: gmailCheck.error || 'Invalid Gmail username.' };
    }
    const mobileCheck = validateMobileNumber(payload.phone);
    if (!mobileCheck.valid) {
      return { success: false, field: 'phone', message: mobileCheck.error || 'Invalid 10-digit mobile number.' };
    }
    if (!payload.password || payload.password.length < 4) {
      return { success: false, field: 'password', message: 'Password must be at least 4 characters.' };
    }

    return apiSendRegistrationOtp({
      name: cleanName,
      username: gmailCheck.username,
      phone: mobileCheck.normalized,
      password: payload.password,
    });
  };

  const verifyGmailOtp = async (payload: {
    email: string;
    otp: string;
    password: string;
  }): Promise<VerifyOtpResponse> => {
    const res = await apiVerifyRegistrationOtp({ email: payload.email, otp: payload.otp });
    if (!res.success || !res.user || res.user.emailVerified !== true) {
      return res;
    }

    const verifiedUser: UserProfile = { ...res.user, emailVerified: true };
    purgeFreshAccountKeys(verifiedUser.id);

    setRegisteredAccounts(prev => {
      const filtered = prev.filter(acc => acc.user.email.toLowerCase() !== verifiedUser.email.toLowerCase());
      return [...filtered, { user: verifiedUser, pass: payload.password }];
    });
    setUser(verifiedUser);
    setSavedPassword(payload.password);
    localStorage.setItem('ts_user_password', payload.password);
    sessionStorage.setItem('ts_unlocked_session', 'true');
    setIsLocked(false);

    return { ...res, user: verifiedUser };
  };

  const register = (name: string, email: string, pass: string, phone?: string) => {
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      return { success: false, message: 'Please enter your full name (at least 2 characters).' };
    }

    const emailCheck = validateEmail(email || '');
    if (!emailCheck.valid) {
      return {
        success: false,
        message: emailCheck.error || 'Please enter a valid Gmail address.'
      };
    }

    if (!emailCheck.normalized.endsWith('@gmail.com')) {
      return {
        success: false,
        message: 'New registrations require a valid @gmail.com address verified via OTP.'
      };
    }

    const mobileCheck = validateMobileNumber(phone || '');
    if (!mobileCheck.valid) {
      return {
        success: false,
        message: mobileCheck.error || 'Please enter a valid 10-digit mobile number.'
      };
    }

    if (!pass || pass.length < 4) {
      return { success: false, message: 'Password must be at least 4 characters.' };
    }

    const cleanEmail = emailCheck.normalized;
    const cleanPhone = mobileCheck.normalized;

    // Check if account already exists with same email, mobile number, or name
    const emailExists = registeredAccounts.some(acc => acc.user.email.toLowerCase() === cleanEmail);
    if (emailExists) {
      return {
        success: false,
        message: 'An account with this email already exists! Please Sign In instead.'
      };
    }

    if (cleanPhone) {
      const phoneExists = registeredAccounts.some(acc => acc.user.phone && acc.user.phone === cleanPhone);
      if (phoneExists) {
        return {
          success: false,
          message: 'An account with this mobile number already exists! Please Sign In.'
        };
      }
    }

    const nameExists = registeredAccounts.some(acc => acc.user.name.toLowerCase() === name.trim().toLowerCase());
    if (nameExists) {
      return {
        success: false,
        message: 'A trader profile with this name already exists. Please choose a unique name.'
      };
    }

    const newUser: UserProfile = {
      id: `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      isGuest: false,
      emailVerified: true,
      joinedAt: Date.now(),
      notificationsEnabled: true,
    };

    purgeFreshAccountKeys(newUser.id);

    const newAccount: StoredAccount = {
      user: newUser,
      pass
    };

    setRegisteredAccounts(prev => [...prev, newAccount]);
    setUser(newUser);
    setSavedPassword(pass);
    localStorage.setItem('ts_user_password', pass);
    sessionStorage.setItem('ts_unlocked_session', 'true');
    setIsLocked(false);
    setIsAuthModalOpen(false);
    return { success: true, message: `Account created successfully! Welcome, ${newUser.name}!` };
  };

  const resetPassword = (email: string, newPass: string) => {
    if (!newPass || newPass.length < 4) {
      return { success: false, message: 'New password must be at least 4 characters.' };
    }
    const cleanEmail = email.trim().toLowerCase();
    setRegisteredAccounts(prev =>
      prev.map(acc =>
        acc.user.email.toLowerCase() === cleanEmail ? { ...acc, pass: newPass } : acc
      )
    );
    setSavedPassword(newPass);
    localStorage.setItem('ts_user_password', newPass);
    void apiResetPassword(cleanEmail, newPass);
    return { success: true, message: 'Password reset successfully! You can now log in.' };
  };

  const toggleNotifications = (enabled?: boolean) => {
    if (!user) return false;
    const nextState = enabled !== undefined ? enabled : !user.notificationsEnabled;
    const updatedUser = { ...user, notificationsEnabled: nextState };
    setUser(updatedUser);
    setRegisteredAccounts(prev =>
      prev.map(acc => (acc.user.id === updatedUser.id ? { ...acc, user: updatedUser } : acc))
    );
    if (!updatedUser.isGuest) {
      void apiUpdateNotifications(updatedUser.id, nextState);
    }
    return nextState;
  };

  const guestLogin = () => {
    const guestUser: UserProfile = {
      id: `guest-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: 'Guest Trader',
      email: 'guest@tradesense.pro',
      isGuest: true,
      joinedAt: Date.now(),
      notificationsEnabled: true,
    };
    ['ts_cash_balance', 'ts_positions', 'ts_order_history', 'ts_reset_count'].forEach(k =>
      localStorage.removeItem(k)
    );
    localStorage.removeItem(`ts_acct_${guestUser.id}_trading`);
    localStorage.removeItem(`ts_acct_${guestUser.id}_sentinel`);
    localStorage.removeItem(`ts_acct_${guestUser.id}_chat`);
    setUser(guestUser);
    setSavedPassword('guest');
    localStorage.setItem('ts_user_password', 'guest');
    sessionStorage.setItem('ts_unlocked_session', 'true');
    setIsLocked(false);
    setIsAuthModalOpen(false);
  };

  const unlockApp = (pass: string) => {
    const registeredPass = user
      ? registeredAccounts.find(acc => acc.user.id === user.id)?.pass
      : undefined;
    const validPass = registeredPass || savedPassword;
    // Check against user's registered password or guest mode
    if ((validPass && pass === validPass) || (user?.isGuest && pass === 'guest')) {
      setIsLocked(false);
      sessionStorage.setItem('ts_unlocked_session', 'true');
      return { success: true, message: 'Terminal unlocked successfully!' };
    }
    return { success: false, message: 'Incorrect password! Please try again.' };
  };

  const lockApp = () => {
    sessionStorage.removeItem('ts_unlocked_session');
    setIsLocked(true);
  };

  const [previousUser, setPreviousUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('ts_previous_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  const logout = (fromSwitchAccount?: boolean | React.MouseEvent) => {
    if (user) {
      localStorage.setItem('ts_previous_user', JSON.stringify(user));
      setPreviousUser(user);
    }
    if (fromSwitchAccount === true) {
      sessionStorage.setItem('ts_return_to_lock', 'true');
    } else {
      sessionStorage.removeItem('ts_return_to_lock');
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
    sessionStorage.removeItem('ts_unlocked_session');
    setIsLocked(false);
    setIsAuthModalOpen(true);
  };

  const switchToPreviousAccount = () => {
    const prev = previousUser || (localStorage.getItem('ts_previous_user') ? JSON.parse(localStorage.getItem('ts_previous_user')!) : null);
    if (prev) {
      setUser(prev);
      sessionStorage.removeItem('ts_return_to_lock');
      setIsAuthModalOpen(false);
      setIsLocked(true);
    } else {
      sessionStorage.removeItem('ts_return_to_lock');
      setIsLocked(false);
      setIsAuthModalOpen(true);
    }
  };

  const openAuthModal = () => setIsAuthModalOpen(true);
  const closeAuthModal = () => setIsAuthModalOpen(false);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLocked,
        login,
        register,
        registerWithGmail,
        checkGmailAvailability,
        requestGmailOtp,
        verifyGmailOtp,
        resetPassword,
        toggleNotifications,
        guestLogin,
        logout,
        lockApp,
        unlockApp,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        switchToPreviousAccount
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
