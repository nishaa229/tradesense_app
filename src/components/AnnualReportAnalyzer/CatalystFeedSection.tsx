import React, { useEffect, useState } from 'react';
import { Stock, CatalystCategory } from '../../types';
import { CatalystFetchResult, fetchStockCatalystsAndEarnings } from '../../services/catalystService';
import {
  Newspaper,
  CalendarClock,
  RefreshCw,
  Loader2,
  AlertTriangle,
  ExternalLink,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';

interface CatalystFeedSectionProps {
  stock: Stock;
  companyName?: string;
}

const CATEGORY_LABELS: Record<'ALL' | CatalystCategory, string> = {
  ALL: 'All',
  EARNINGS: 'Earnings',
  DEAL: 'Deal',
  REGULATORY: 'Regulatory',
  GUIDANCE: 'Guidance',
};

export const CatalystFeedSection: React.FC<CatalystFeedSectionProps> = ({ stock, companyName }) => {
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | CatalystCategory>('ALL');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<CatalystFetchResult | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    fetchStockCatalystsAndEarnings(stock, companyName)
      .then(result => {
        if (cancelled) return;
        setData(result);
        setLoading(false);
      })
      .catch(err => {
        if (cancelled) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load catalyst feed right now.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [stock.symbol, companyName, reloadNonce]);

  const filteredItems = (data?.items || []).filter(
    item => selectedCategory === 'ALL' || item.category === selectedCategory
  );

  const warning = data?.earningsWarning;

  return (
    <div className="pt-4 border-t border-[var(--ts-border-subtle)] space-y-3.5">
      {/* Header + Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Newspaper className="w-4 h-4 text-[var(--ts-text-secondary)]" />
          <span className="text-xs font-bold text-[var(--ts-text-primary)] uppercase tracking-wider">
            News Catalysts &amp; Earnings Watch ({stock.symbol})
          </span>
          {data && (
            <span
              className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: data.sourceMode === 'LIVE_FEED' ? 'var(--ts-profit-bg)' : 'var(--ts-pill-bg)',
                color: data.sourceMode === 'LIVE_FEED' ? 'var(--ts-profit)' : 'var(--ts-text-secondary)',
              }}
            >
              {data.sourceMode === 'LIVE_FEED' ? 'Live News Wire' : 'Telemetry & Calendar'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex bg-[var(--ts-pill-bg)] p-0.5 rounded-full text-[10px] font-semibold">
            {(['ALL', 'EARNINGS', 'DEAL', 'REGULATORY', 'GUIDANCE'] as const).map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-full transition ${
                  selectedCategory === cat
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setReloadNonce(n => n + 1)}
            disabled={loading}
            className="w-7 h-7 rounded-full ts-btn-secondary flex items-center justify-center disabled:opacity-45"
            title="Refresh catalysts & earnings schedule"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Upcoming Earnings / Results Warning Banner */}
      {warning && (
        <div
          className="p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
          style={
            warning.severity === 'HIGH'
              ? {
                  backgroundColor: 'var(--ts-loss-bg)',
                  borderColor: 'var(--ts-loss-border)',
                }
              : warning.severity === 'MEDIUM'
              ? {
                  backgroundColor: 'rgba(217, 119, 6, 0.10)',
                  borderColor: 'rgba(217, 119, 6, 0.30)',
                }
              : {
                  backgroundColor: 'var(--ts-bg-surface-muted)',
                  borderColor: 'var(--ts-border-subtle)',
                }
          }
        >
          <div className="flex items-start gap-2 min-w-0">
            <CalendarClock
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{
                color:
                  warning.severity === 'HIGH'
                    ? 'var(--ts-loss)'
                    : warning.severity === 'MEDIUM'
                    ? '#D97706'
                    : 'var(--ts-text-secondary)',
              }}
            />
            <div className="text-[var(--ts-text-primary)] leading-snug">{warning.warningMessage}</div>
          </div>

          <span
            className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full shrink-0 self-start sm:self-center"
            style={{
              backgroundColor:
                warning.severity === 'HIGH'
                  ? 'var(--ts-loss)'
                  : warning.severity === 'MEDIUM'
                  ? '#D97706'
                  : 'var(--ts-pill-bg)',
              color: warning.severity === 'LOW' ? 'var(--ts-text-secondary)' : '#FFFFFF',
            }}
          >
            {warning.daysRemaining === 0 ? 'TODAY' : `IN ${warning.daysRemaining}D`} • {warning.nextEarningsDateLabel}
          </span>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="py-5 px-4 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] flex items-center justify-center gap-2 text-xs text-[var(--ts-text-secondary)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Fetching live catalysts &amp; results schedule for {stock.symbol}...</span>
        </div>
      )}

      {/* Error State */}
      {!loading && errorMsg && (
        <div
          className="p-3 rounded-2xl border text-xs flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--ts-loss-bg)',
            borderColor: 'var(--ts-loss-border)',
            color: 'var(--ts-loss)',
          }}
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setReloadNonce(n => n + 1)}
            className="px-2.5 py-1 rounded-full ts-btn-secondary text-[10px] font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty State when filtered category has 0 items */}
      {!loading && !errorMsg && filteredItems.length === 0 && (
        <div className="py-5 px-4 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] text-center text-xs text-[var(--ts-text-secondary)]">
          No {selectedCategory === 'ALL' ? '' : `${CATEGORY_LABELS[selectedCategory]} `}catalysts found for{' '}
          <strong className="text-[var(--ts-text-primary)]">{stock.symbol}</strong>. Try switching to All categories.
        </div>
      )}

      {/* Catalyst Cards List */}
      {!loading && !errorMsg && filteredItems.length > 0 && (
        <div className="space-y-2">
          {data?.errorMessage && (
            <div className="text-[10px] text-[var(--ts-text-muted)] font-mono px-1">
              Note: {data.errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filteredItems.map(item => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-primary)] uppercase">
                      {CATEGORY_LABELS[item.category]}
                    </span>
                    <span
                      className="text-[9px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
                      style={{
                        backgroundColor:
                          item.impact === 'POSITIVE'
                            ? 'var(--ts-profit-bg)'
                            : item.impact === 'NEGATIVE'
                            ? 'var(--ts-loss-bg)'
                            : 'var(--ts-pill-bg)',
                        color:
                          item.impact === 'POSITIVE'
                            ? 'var(--ts-profit)'
                            : item.impact === 'NEGATIVE'
                            ? 'var(--ts-loss)'
                            : 'var(--ts-text-secondary)',
                      }}
                    >
                      {item.impact === 'POSITIVE' ? (
                        <TrendingUp className="w-2.5 h-2.5" />
                      ) : item.impact === 'NEGATIVE' ? (
                        <TrendingDown className="w-2.5 h-2.5" />
                      ) : (
                        <Minus className="w-2.5 h-2.5" />
                      )}
                      {item.impact}
                    </span>
                  </div>

                  <div className="text-xs font-bold text-[var(--ts-text-primary)] leading-snug">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-[var(--ts-text-secondary)] leading-relaxed">
                    {item.summary}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono text-[var(--ts-text-muted)] pt-1.5 border-t border-[var(--ts-border-subtle)]">
                  <span>
                    {item.source} •{' '}
                    {new Date(item.publishedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--ts-text-primary)] hover:underline font-semibold"
                    >
                      <span>Source</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
