import { Order, OrderMode, OrderType, Position } from '../types';
import { API_BASE_URL } from './apiConfig';

const TRADING_API_BASE =
  (import.meta as any).env?.VITE_TRADING_API_URL || `${API_BASE_URL}/api/trading`;

export interface RemoteTradingAccount {
  accountId: string;
  userMeta?: {
    name?: string;
    email?: string;
    isGuest?: boolean;
  };
  cashBalance: number;
  initialBalance: number;
  resetCount: number;
  positions: Position[];
  orders: Order[];
  watchlist?: string[];
}

export interface TradingApiResult<T = RemoteTradingAccount> {
  ok: boolean;
  reachable: boolean;
  account?: T;
  message?: string;
}

export async function apiFetchTradingAccount(accountId: string): Promise<TradingApiResult> {
  try {
    const res = await fetch(`${TRADING_API_BASE}/${encodeURIComponent(accountId)}`, {
      method: 'GET',
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { ok: false, reachable: true, message: data?.message };
    }
    return { ok: true, reachable: true, account: data.account as RemoteTradingAccount };
  } catch {
    return { ok: false, reachable: false, message: 'Backend unreachable, using localStorage fallback' };
  }
}

export async function apiSyncTradingAccount(
  accountId: string,
  payload: {
    cashBalance: number;
    positions: Position[];
    orders: Order[];
    resetCount: number;
    userMeta?: { name: string; email: string; isGuest: boolean };
  }
): Promise<TradingApiResult> {
  try {
    const res = await fetch(`${TRADING_API_BASE}/${encodeURIComponent(accountId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { ok: false, reachable: true, message: data?.message };
    }
    return { ok: true, reachable: true, account: data.account as RemoteTradingAccount };
  } catch {
    return { ok: false, reachable: false };
  }
}

export async function apiExecuteTrade(
  accountId: string,
  payload: {
    orderId: string;
    symbol: string;
    stockName: string;
    type: OrderType;
    mode: OrderMode;
    quantity: number;
    price: number;
    timestamp: number;
    source: 'TradeSense' | 'Angel One' | 'Groww' | 'Zerodha';
    userMeta?: { name: string; email: string; isGuest: boolean };
  }
): Promise<TradingApiResult> {
  try {
    const res = await fetch(`${TRADING_API_BASE}/${encodeURIComponent(accountId)}/trades`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { ok: false, reachable: true, message: data?.message };
    }
    return { ok: true, reachable: true, account: data.account as RemoteTradingAccount };
  } catch {
    return { ok: false, reachable: false };
  }
}

export async function apiResetBalance(accountId: string): Promise<TradingApiResult> {
  try {
    const res = await fetch(`${TRADING_API_BASE}/${encodeURIComponent(accountId)}/balance/reset`, {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { ok: false, reachable: true, message: data?.message };
    }
    return { ok: true, reachable: true, account: data.account as RemoteTradingAccount };
  } catch {
    return { ok: false, reachable: false };
  }
}

export async function apiClearOrders(accountId: string): Promise<TradingApiResult> {
  try {
    const res = await fetch(`${TRADING_API_BASE}/${encodeURIComponent(accountId)}/orders`, {
      method: 'DELETE',
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { ok: false, reachable: true, message: data?.message };
    }
    return { ok: true, reachable: true, account: data.account as RemoteTradingAccount };
  } catch {
    return { ok: false, reachable: false };
  }
}

export interface WatchlistApiResult {
  ok: boolean;
  reachable: boolean;
  watchlist?: string[];
  message?: string;
}

export async function apiFetchWatchlist(accountId: string): Promise<WatchlistApiResult> {
  try {
    const res = await fetch(`${TRADING_API_BASE}/${encodeURIComponent(accountId)}/watchlist`, {
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { ok: false, reachable: true, message: data?.message };
    }
    return {
      ok: true,
      reachable: true,
      watchlist: Array.isArray(data.watchlist) ? data.watchlist : [],
    };
  } catch {
    return { ok: false, reachable: false };
  }
}

export async function apiSaveWatchlist(
  accountId: string,
  watchlist: string[]
): Promise<WatchlistApiResult> {
  try {
    const res = await fetch(`${TRADING_API_BASE}/${encodeURIComponent(accountId)}/watchlist`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ watchlist }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { ok: false, reachable: true, message: data?.message };
    }
    return {
      ok: true,
      reachable: true,
      watchlist: Array.isArray(data.watchlist) ? data.watchlist : [],
    };
  } catch {
    return { ok: false, reachable: false };
  }
}
