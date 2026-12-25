import { AnnualReportAnalysis, ChatMessage, Order, Position, Stock, TradePostMortemResult } from '../types';
import { API_BASE_URL } from './apiConfig';

const AI_API_BASE = `${API_BASE_URL}/api/ai`;

export async function apiAiChat(payload: {
  query: string;
  history: ChatMessage[];
  selectedStock: Stock;
  userPortfolio: {
    cashBalance: number;
    totalEquity: number;
  };
  positions: Position[];
  orders: Order[];
  sentinel: {
    disciplineScore: number;
    recentTradeCount15m: number;
    threatLevel: string;
    coolDownActive: boolean;
  };
  indices: Array<{ symbol: string; price: number; changePercent: number }>;
  isRealMarketHours: boolean;
}): Promise<{ success: boolean; reply?: string; message?: string }> {
  const res = await fetch(`${AI_API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || 'AI chat request failed');
  }
  return { success: true, reply: String(data.reply || '') };
}

export async function apiRunPostMortem(payload: {
  symbol: string;
  stock?: Partial<Stock> | null;
  orders: Order[];
  openPosition?: Position | null;
  portfolio: { cashBalance: number; totalCurrentValue: number };
  sentinel: { disciplineScore: number; threatLevel: string };
}): Promise<TradePostMortemResult> {
  const res = await fetch(`${AI_API_BASE}/post-mortem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(18000),
  });
  const data = await res.json();
  if (!res.ok || !data?.success || !data?.result) {
    throw new Error(data?.message || 'Post-mortem analysis failed');
  }
  return data.result as TradePostMortemResult;
}

export async function apiAnalyzeReport(payload: {
  symbol: string;
  stock?: Partial<Stock>;
}): Promise<AnnualReportAnalysis> {
  const res = await fetch(`${AI_API_BASE}/analyze-report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(18000),
  });
  const data = await res.json();
  if (!res.ok || !data?.success || !data?.analysis) {
    throw new Error(data?.message || 'Report analysis failed');
  }
  return data.analysis as AnnualReportAnalysis;
}

export async function apiAnalyzeDocument(payload: {
  text: string;
  fileName: string;
}): Promise<AnnualReportAnalysis> {
  const res = await fetch(`${AI_API_BASE}/analyze-document`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json();
  if (!res.ok || !data?.success || !data?.analysis) {
    throw new Error(data?.message || 'Document analysis failed');
  }
  return data.analysis as AnnualReportAnalysis;
}
