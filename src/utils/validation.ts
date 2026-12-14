export interface ValidationResult {
  valid: boolean;
  normalized: string;
  error: string | null;
}

const LOCAL_PART_REGEX = /^[A-Za-z0-9._%+-]+$/;
const DOMAIN_LABEL_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
const FINAL_TLD_REGEX = /^[A-Za-z]{2,}$/;

const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gimail.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cmo': 'gmail.com',
  'gamil.co': 'gmail.com',
  'gamil.con': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'yaoo.com': 'yahoo.com',
  'yhaoo.com': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'yahoo.cm': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yaho.co.in': 'yahoo.co.in',
  'hotmal.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'hotamil.com': 'hotmail.com',
  'hotmaill.com': 'hotmail.com',
  'hotmail.co': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'outloook.com': 'outlook.com',
  'otulook.com': 'outlook.com',
  'outlook.co': 'outlook.com',
  'outlook.con': 'outlook.com',
  'iclod.com': 'icloud.com',
  'icoud.com': 'icloud.com',
  'icloud.con': 'icloud.com',
  'protonmal.com': 'protonmail.com',
  'protonmial.com': 'protonmail.com',
  'redifmail.com': 'rediffmail.com',
  'rediffmal.com': 'rediffmail.com',
};

export const validateEmail = (rawEmail: string): ValidationResult => {
  const trimmed = rawEmail.trim();
  const normalizedFallback = trimmed.toLowerCase();

  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      error: 'Invalid email address: email is required (e.g., name@example.com)',
    };
  }

  // Reject any internal whitespace anywhere in the email
  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: 'Invalid email address: spaces are not allowed inside an email',
    };
  }

  if (trimmed.length > 254) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: 'Invalid email address: must not exceed 254 characters',
    };
  }

  // Must contain exactly one @ separating local-part and domain-part
  const parts = trimmed.split('@');
  if (parts.length !== 2) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: 'Invalid email address: must contain a single "@" symbol (e.g., name@example.com)',
    };
  }

  const [localPart, rawDomain] = parts;

  // Validate local-part (before @)
  if (localPart.length < 1 || localPart.length > 64) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: 'Invalid email address: username before "@" must be 1–64 characters',
    };
  }

  if (localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: 'Invalid email address: cannot start, end, or repeat dots (..) before "@"',
    };
  }

  if (!LOCAL_PART_REGEX.test(localPart)) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: 'Invalid email address: only letters, numbers, and . _ % + - are allowed before "@"',
    };
  }

  // Validate domain-part (after @)
  const domain = rawDomain.toLowerCase();
  if (!domain || !domain.includes('.')) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: 'Invalid email address: domain must include a valid extension (e.g., @gmail.com)',
    };
  }

  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: 'Invalid email address: domain cannot start, end, or repeat dots (..)',
    };
  }

  const labels = domain.split('.');
  if (labels.length < 2 || labels.some(label => label.length < 1 || label.length > 63 || !DOMAIN_LABEL_REGEX.test(label))) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: 'Invalid email address: domain labels must use valid letters, numbers, or internal hyphens',
    };
  }

  const finalTld = labels[labels.length - 1];
  if (!FINAL_TLD_REGEX.test(finalTld)) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: 'Invalid email address: top-level domain must be at least 2 letters (e.g., .com, .in, .org)',
    };
  }

  const typoSuggestion = COMMON_DOMAIN_TYPOS[domain];
  if (typoSuggestion) {
    return {
      valid: false,
      normalized: normalizedFallback,
      error: `Invalid email domain — did you mean @${typoSuggestion}?`,
    };
  }

  return {
    valid: true,
    normalized: `${localPart.toLowerCase()}@${domain}`,
    error: null,
  };
};

export const sanitizeMobileDigits = (rawPhone: string): string => {
  return rawPhone.replace(/\D/g, '').slice(0, 10);
};

export const validateMobileNumber = (rawPhone: string): ValidationResult => {
  const digits = rawPhone.replace(/\D/g, '');

  if (digits.length === 0 || /[^\d\s()+-]/.test(rawPhone.trim())) {
    return {
      valid: false,
      normalized: digits.slice(0, 10),
      error: 'Please enter a valid 10-digit mobile number',
    };
  }

  if (digits.length !== 10) {
    return {
      valid: false,
      normalized: digits,
      error: 'Please enter a valid 10-digit mobile number',
    };
  }

  // Reject repeated digits (e.g., 9999999999, 0000000000) or sequential dummy numbers
  if (
    /^(\d)\1{9}$/.test(digits) ||
    digits === '0123456789' ||
    digits === '1234567890'
  ) {
    return {
      valid: false,
      normalized: digits,
      error: 'Please enter a valid active 10-digit mobile number',
    };
  }

  // Standard Indian 10-digit mobile numbers begin with 6, 7, 8, or 9
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      error: 'Please enter a valid 10-digit mobile number (starting with 6-9)',
    };
  }

  return {
    valid: true,
    normalized: digits,
    error: null,
  };
};

// Valid Gmail username characters: letters (a-z, A-Z), numbers (0-9), and full stops (.)
const GMAIL_USERNAME_CHARS_REGEX = /^[A-Za-z0-9.]+$/;

export interface GmailValidationResult {
  valid: boolean;
  username: string;
  email: string;
  error: string | null;
}

export const validateGmailUsername = (rawUsername: string): GmailValidationResult => {
  const trimmed = rawUsername.trim();
  const constructed = trimmed ? `${trimmed.toLowerCase()}@gmail.com` : '';

  if (!trimmed) {
    return {
      valid: false,
      username: '',
      email: '',
      error: 'Please enter a Gmail username',
    };
  }

  if (/\s/.test(rawUsername)) {
    return {
      valid: false,
      username: rawUsername,
      email: constructed,
      error: 'Spaces are not allowed in a Gmail username',
    };
  }

  if (trimmed.includes('@')) {
    return {
      valid: false,
      username: trimmed,
      email: '',
      error: 'Enter only your username — @gmail.com is added automatically',
    };
  }

  if (!GMAIL_USERNAME_CHARS_REGEX.test(trimmed)) {
    return {
      valid: false,
      username: trimmed,
      email: constructed,
      error: 'Only letters (a–z, A–Z), numbers (0–9), and full stops (.) are allowed',
    };
  }

  if (trimmed.startsWith('.') || trimmed.endsWith('.')) {
    return {
      valid: false,
      username: trimmed,
      email: constructed,
      error: 'Gmail username cannot start or end with a full stop (.)',
    };
  }

  if (trimmed.includes('..')) {
    return {
      valid: false,
      username: trimmed,
      email: constructed,
      error: 'Gmail username cannot contain consecutive full stops (..)',
    };
  }

  return {
    valid: true,
    username: trimmed,
    email: `${trimmed.toLowerCase()}@gmail.com`,
    error: null,
  };
};

export const buildGmailAddress = (username: string): string => {
  const clean = username.trim().toLowerCase();
  return clean ? `${clean}@gmail.com` : '';
};
