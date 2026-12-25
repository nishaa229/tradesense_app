const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export const PRODUCTION_API_BASE = 'https://tradesense-app-iwo0.onrender.com';

export const API_BASE_URL: string =
  (import.meta as any).env?.VITE_API_BASE_URL ||
  (isLocalHost ? 'http://localhost:5000' : PRODUCTION_API_BASE);

export const YFINANCE_API_BASE: string =
  (import.meta as any).env?.VITE_API_BASE_URL ||
  (isLocalHost ? '' : PRODUCTION_API_BASE);
