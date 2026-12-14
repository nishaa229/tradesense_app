const GMAIL_USERNAME_CHARS_REGEX = /^[A-Za-z0-9.]+$/;

const LOCAL_PART_REGEX = /^[A-Za-z0-9._%+-]+$/;
const DOMAIN_LABEL_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
const FINAL_TLD_REGEX = /^[A-Za-z]{2,}$/;

export function validateGmailUsername(rawUsername) {
  if (typeof rawUsername !== 'string') {
    return { valid: false, username: '', email: '', error: 'Please enter a Gmail username' };
  }

  const trimmed = rawUsername.trim();
  const constructed = trimmed ? `${trimmed.toLowerCase()}@gmail.com` : '';

  if (!trimmed) {
    return { valid: false, username: '', email: '', error: 'Please enter a Gmail username' };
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
}

// Gmail ignores periods in the local-part for mailbox routing/uniqueness
export function canonicalGmailEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  const [local, domain] = clean.split('@');
  if (domain === 'gmail.com' && local) {
    return `${local.replace(/\./g, '')}@gmail.com`;
  }
  return clean;
}

export function validateLoginEmail(rawEmail) {
  const trimmed = String(rawEmail || '').trim();
  if (!trimmed || /\s/.test(trimmed) || trimmed.length > 254) {
    return { valid: false, normalized: '', error: 'Please enter a valid email address' };
  }
  const parts = trimmed.split('@');
  if (parts.length !== 2) {
    return { valid: false, normalized: '', error: 'Please enter a valid email address' };
  }
  const [localPart, rawDomain] = parts;
  const domain = rawDomain.toLowerCase();
  if (
    !localPart ||
    localPart.length > 64 ||
    localPart.startsWith('.') ||
    localPart.endsWith('.') ||
    localPart.includes('..') ||
    !LOCAL_PART_REGEX.test(localPart)
  ) {
    return { valid: false, normalized: '', error: 'Please enter a valid email address' };
  }
  if (!domain || !domain.includes('.') || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return { valid: false, normalized: '', error: 'Please enter a valid email address' };
  }
  const labels = domain.split('.');
  if (
    labels.length < 2 ||
    labels.some((l) => l.length < 1 || l.length > 63 || !DOMAIN_LABEL_REGEX.test(l)) ||
    !FINAL_TLD_REGEX.test(labels[labels.length - 1])
  ) {
    return { valid: false, normalized: '', error: 'Please enter a valid email address' };
  }

  return { valid: true, normalized: `${localPart.toLowerCase()}@${domain}`, error: null };
}

export function validateMobileNumber(rawPhone) {
  const raw = String(rawPhone || '');
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 0 || /[^\d\s()+-]/.test(raw.trim()) || digits.length !== 10) {
    return { valid: false, normalized: digits.slice(0, 10), error: 'Please enter a valid 10-digit mobile number' };
  }
  if (/^(\d)\1{9}$/.test(digits) || digits === '0123456789' || digits === '1234567890') {
    return { valid: false, normalized: digits, error: 'Please enter a valid active 10-digit mobile number' };
  }
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      error: 'Please enter a valid 10-digit mobile number (starting with 6-9)',
    };
  }
  return { valid: true, normalized: digits, error: null };
}
