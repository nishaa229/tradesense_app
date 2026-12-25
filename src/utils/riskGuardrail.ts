import { OrderType } from '../types';

export interface PreTradeRiskInput {
  side: OrderType;
  symbol: string;
  quantity: number;
  entryPrice: number;
  stopLossPrice: number | null;
  targetPrice: number | null;
  enableStopLoss: boolean;
  accountEquity: number;
  availableCash: number;
  existingPositionValue: number;
  heldQuantity: number;
  riskPercent: number;
  coolDownActive: boolean;
  threatLevel: 'NORMAL' | 'ELEVATED' | 'DANGER';
}

export interface PreTradeRiskResult {
  status: 'PASS' | 'WARNING' | 'BLOCK';
  suggestedQuantity: number;
  perShareRisk: number;
  maxRiskBudget: number;
  tradeRiskAmount: number;
  tradeRiskPercent: number;
  riskRewardRatio: number | null;
  postTradeExposurePercent: number;
  blockReasons: string[];
  warnings: string[];
}

const RISK_PCT_STORAGE_KEY = 'ts_preferred_risk_pct';

export function getSavedRiskPercent(): number {
  try {
    const raw = localStorage.getItem(RISK_PCT_STORAGE_KEY);
    if (raw) {
      const num = parseFloat(raw);
      if (Number.isFinite(num) && num >= 0.25 && num <= 5) return num;
    }
  } catch {}
  return 2;
}

export function savePreferredRiskPercent(pct: number): void {
  try {
    if (Number.isFinite(pct) && pct >= 0.25 && pct <= 5) {
      localStorage.setItem(RISK_PCT_STORAGE_KEY, String(pct));
    }
  } catch {}
}

/**
 * Pure dynamic pre-trade guardrail & position auto-sizer evaluated whenever inputs,
 * prices, brackets, capital, or sentinel risk states change.
 */
export function evaluatePreTradeRisk(input: PreTradeRiskInput): PreTradeRiskResult {
  const safeEquity = Math.max(1, input.accountEquity);
  const safeEntry = Math.max(0.01, input.entryPrice);
  const safeQty = Math.max(0, Math.floor(input.quantity));
  const safeRiskPct = Math.min(5, Math.max(0.25, input.riskPercent));
  const maxRiskBudget = parseFloat(((safeEquity * safeRiskPct) / 100).toFixed(2));

  const sl = input.enableStopLoss && input.stopLossPrice && input.stopLossPrice > 0 ? input.stopLossPrice : null;
  const tp = input.enableStopLoss && input.targetPrice && input.targetPrice > 0 ? input.targetPrice : null;

  // Dynamic per-share risk distance
  let perShareRisk = parseFloat((safeEntry * 0.02).toFixed(2)); // 2% fallback when SL disabled
  if (input.side === 'BUY' && sl !== null && sl < safeEntry) {
    perShareRisk = parseFloat(Math.max(0.05, safeEntry - sl).toFixed(2));
  } else if (input.side === 'SELL' && sl !== null && sl > safeEntry) {
    perShareRisk = parseFloat(Math.max(0.05, sl - safeEntry).toFixed(2));
  }

  // Auto-sized optimal share count capped by available cash (BUY) or held qty (SELL)
  const maxAffordableBuy = Math.max(0, Math.floor(input.availableCash / safeEntry));
  const rawIdealQty = Math.max(1, Math.floor(maxRiskBudget / Math.max(0.05, perShareRisk)));
  const suggestedQuantity =
    input.side === 'BUY'
      ? Math.max(0, Math.min(rawIdealQty, maxAffordableBuy))
      : Math.max(0, input.heldQuantity);

  const notionalOrderValue = safeQty * safeEntry;
  const tradeRiskAmount = parseFloat((safeQty * perShareRisk).toFixed(2));
  const tradeRiskPercent = parseFloat(((tradeRiskAmount / safeEquity) * 100).toFixed(2));
  const postTradeExposure =
    input.side === 'BUY'
      ? input.existingPositionValue + notionalOrderValue
      : Math.max(0, input.existingPositionValue - notionalOrderValue);
  const postTradeExposurePercent = parseFloat(((postTradeExposure / safeEquity) * 100).toFixed(1));

  // Risk-to-Reward ratio
  let riskRewardRatio: number | null = null;
  if (input.side === 'BUY' && tp !== null && tp > safeEntry && sl !== null && sl < safeEntry) {
    riskRewardRatio = parseFloat(((tp - safeEntry) / Math.max(0.05, safeEntry - sl)).toFixed(2));
  } else if (input.side === 'SELL' && tp !== null && tp < safeEntry && sl !== null && sl > safeEntry) {
    riskRewardRatio = parseFloat(((safeEntry - tp) / Math.max(0.05, sl - safeEntry)).toFixed(2));
  }

  const blockReasons: string[] = [];
  const warnings: string[] = [];

  if (input.coolDownActive) {
    blockReasons.push('Overtrading Cool-Down Lockout is active');
  }

  if (safeQty <= 0) {
    blockReasons.push('Quantity must be at least 1 share');
  }

  if (input.side === 'BUY') {
    if (notionalOrderValue > input.availableCash) {
      blockReasons.push(
        `Insufficient cash: needs ₹${notionalOrderValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
      );
    }

    if (!input.enableStopLoss) {
      warnings.push('No Stop-Loss bracket set — order is unprotected');
    } else {
      if (sl === null || sl >= safeEntry) {
        blockReasons.push(`BUY Stop-Loss (₹${(sl ?? 0).toFixed(2)}) must be below Entry (₹${safeEntry.toFixed(2)})`);
      }

      if (tp !== null && tp <= safeEntry) {
        blockReasons.push(`BUY Target (₹${tp.toFixed(2)}) must be above Entry (₹${safeEntry.toFixed(2)})`);
      }

      if (tradeRiskAmount > maxRiskBudget * 1.5 && safeQty > 1) {
        blockReasons.push(
          `Trade risk ₹${tradeRiskAmount.toFixed(0)} (${tradeRiskPercent}%) exceeds ${safeRiskPct}% budget (Auto-size: ${suggestedQuantity})`
        );
      } else if (tradeRiskAmount > maxRiskBudget && safeQty > 1) {
        warnings.push(
          `Risk ₹${tradeRiskAmount.toFixed(0)} slightly above ${safeRiskPct}% cap (ideal: ${suggestedQuantity} qty)`
        );
      }

      if (riskRewardRatio !== null && riskRewardRatio < 1.0) {
        blockReasons.push(`Unfavorable Risk-to-Reward (${riskRewardRatio}:1 < 1.0:1 minimum)`);
      } else if (riskRewardRatio !== null && riskRewardRatio < 1.5) {
        warnings.push(`Tight R:R (${riskRewardRatio}:1) — institutional standard is >= 2.0:1`);
      }
    }

    if (postTradeExposurePercent > 50 && safeQty > 0 && input.enableStopLoss) {
      blockReasons.push(
        `${input.symbol} exposure (${postTradeExposurePercent}%) exceeds 50% portfolio limit`
      );
    } else if (postTradeExposurePercent > 35) {
      warnings.push(`High concentration: ${postTradeExposurePercent}% of equity in ${input.symbol}`);
    }

    if (input.threatLevel === 'DANGER') {
      warnings.push('Sentinel Threat DANGER — avoid sizing up while velocity is elevated');
    }
  } else {
    // SELL guardrail (spot holdings exit validation)
    if (input.heldQuantity <= 0) {
      blockReasons.push(`You hold 0 shares of ${input.symbol} to sell`);
    } else if (safeQty > input.heldQuantity) {
      blockReasons.push(`Cannot sell ${safeQty} shares (only ${input.heldQuantity} held)`);
    }
  }

  return {
    status: blockReasons.length > 0 ? 'BLOCK' : warnings.length > 0 ? 'WARNING' : 'PASS',
    suggestedQuantity,
    perShareRisk,
    maxRiskBudget,
    tradeRiskAmount,
    tradeRiskPercent,
    riskRewardRatio,
    postTradeExposurePercent,
    blockReasons,
    warnings,
  };
}
