import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { UserProfile } from '../types';
import { validateEmail, validateMobileNumber } from '../utils/validation';

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLocked: boolean;
  login: (email: string, pass: string, phone?: string, name?: string) => { success: boolean; message: string };
  register: (name: string, email: string, pass: string, phone?: string) => { success: boolean; message: string };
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

const DEFAULT_ACCOUNTS: StoredAccount[] = [
  {
    user: {
      id: 'usr-default',
      name: 'Nisha Parmar',
      email: 'nisha@tradesense.pro',
      phone: '9876543210',
      isGuest: false,
      joinedAt: Date.now() - 86400000,
      notificationsEnabled: true
    },
    pass: '123456'
  },
  {
    user: {
      id: 'usr-demo',
      name: 'Trader Alex',
      email: 'trader@tradesense.com',
      phone: '9123456780',
      isGuest: false,
      joinedAt: Date.now() - 172800000,
      notificationsEnabled: true
    },
    pass: '123456'
  }
];

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Registered accounts database stored in localStorage
  const [registeredAccounts, setRegisteredAccounts] = useState<StoredAccount[]>(() => {
    const saved = localStorage.getItem('ts_registered_accounts');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
    localStorage.setItem('ts_registered_accounts', JSON.stringify(DEFAULT_ACCOUNTS));
    return DEFAULT_ACCOUNTS;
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
    return DEFAULT_ACCOUNTS[0].user;
  });

  // App lock state: if a user was previously logged in and opens the app, lock screen asks for password
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const hasUser = localStorage.getItem('ts_user_profile');
    const wasUnlockedInSession = sessionStorage.getItem('ts_unlocked_session');
    // If user exists and not unlocked in current session, require password unlock!
    return !!hasUser && wasUnlockedInSession !== 'true';
  });

  const [savedPassword, setSavedPassword] = useState<string>(() => {
    return localStorage.getItem('ts_user_password') || '';
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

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

  const login = (email: string, pass: string, phone?: string, name?: string) => {
    const emailCheck = validateEmail(email || '');
    if (!emailCheck.valid) {
      return { success: false, message: emailCheck.error || 'Please enter a valid email address.' };
    }
    if (!pass) {
      return { success: false, message: 'Please enter both email and password.' };
    }

    const cleanEmail = emailCheck.normalized;
    const cleanPhone = phone?.replace(/\D/g, '') || '';

    // Verify against registered accounts
    const account = registeredAccounts.find(acc => acc.user.email.toLowerCase() === cleanEmail);

    if (!account) {
      return {
        success: false,
        message: 'Account not found with this email. Please check credentials or Create Account.'
      };
    }

    // Check password
    if (account.pass !== pass) {
      return {
        success: false,
        message: 'Incorrect password! Please re-check your password.'
      };
    }

    // Optional phone validation if provided
    if (cleanPhone && account.user.phone && account.user.phone !== cleanPhone) {
      return {
        success: false,
        message: 'Mobile number does not match registered account details.'
      };
    }

    // Successful login with registered user data
    setUser(account.user);
    setSavedPassword(account.pass);
    localStorage.setItem('ts_user_password', account.pass);
    sessionStorage.setItem('ts_unlocked_session', 'true');
    setIsLocked(false);
    setIsAuthModalOpen(false);
    return { success: true, message: `Welcome back, ${account.user.name}!` };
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
        message: emailCheck.error || 'Please enter a valid email address (e.g., name@example.com).'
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
      joinedAt: Date.now(),
      notificationsEnabled: true,
    };

    // Ensure no legacy unscoped or leftover storage keys bleed into the fresh account
    ['ts_cash_balance', 'ts_positions', 'ts_order_history', 'ts_reset_count'].forEach(k =>
      localStorage.removeItem(k)
    );
    localStorage.removeItem(`ts_acct_${newUser.id}_trading`);
    localStorage.removeItem(`ts_acct_${newUser.id}_sentinel`);
    localStorage.removeItem(`ts_acct_${newUser.id}_chat`);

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
      // If no prev user, set default user and lock
      const defaultUser: UserProfile = {
        id: 'usr-default',
        name: 'Nisha Parmar',
        email: 'nisha@tradesense.pro',
        isGuest: false,
        joinedAt: Date.now(),
      };
      setUser(defaultUser);
      sessionStorage.removeItem('ts_return_to_lock');
      setIsAuthModalOpen(false);
      setIsLocked(true);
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
