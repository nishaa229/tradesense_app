import React, { useState, useMemo } from 'react';
import { Stock, Language, AnnualReportAnalysis } from '../../types';
import { generateLiveForensicAnnualReport } from '../../data/sampleReports';
import { CatalystFeedSection } from '../AnnualReportAnalyzer/CatalystFeedSection';
import { FileText } from 'lucide-react';

interface CompanyForensicCardProps {
  stock: Stock;
}

export const CompanyForensicCard: React.FC<CompanyForensicCardProps> = ({ stock }) => {
  const [language, setLanguage] = useState<Language>('en');

  const report: AnnualReportAnalysis = useMemo(() => {
    return generateLiveForensicAnnualReport(
      stock.symbol,
      stock.name,
      stock.currentPrice,
      stock.changePercent,
      stock.sector,
      stock.peRatio,
      stock.marketCap
    );
  }, [stock.symbol, stock.currentPrice, stock.changePercent, stock.sector, stock.peRatio, stock.marketCap]);

  const langContent = report.languages[language] || report.languages['en'];

  return (
    <div className="ts-card rounded-[20px] p-5 space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--ts-border-subtle)]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center font-bold text-sm shrink-0">
            {stock.symbol.substring(0, 2)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[var(--ts-text-primary)] tracking-tight">
                {report.companyName}
              </h2>
              <span className="text-xs bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] font-mono font-bold px-2.5 py-0.5 rounded-full">
                {report.symbol}
              </span>
            </div>
            <p className="text-xs text-[var(--ts-text-secondary)] mt-0.5">
              {report.fiscalYear} • <span className="font-semibold text-[var(--ts-text-primary)]">{report.sector}</span>
            </p>
          </div>
        </div>

        {/* Verdict + Score + Language Switcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex bg-[var(--ts-pill-bg)] p-1 rounded-full text-xs font-semibold">
            {(['en', 'hi', 'gu'] as Language[]).map(l => (
              <button
                key={l}
                onClick={() => setLanguage(l)}
                className={`px-3 py-1 rounded-full transition uppercase text-[11px] ${
                  language === l
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                    : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <div className="px-3.5 py-1.5 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] text-center">
            <span className="text-[10px] text-[var(--ts-text-secondary)] uppercase font-semibold block">Verdict</span>
            <span className="text-xs font-bold font-mono" style={{ color: 'var(--ts-profit)' }}>
              {report.marketVerdict}
            </span>
          </div>

          <div className="px-3.5 py-1.5 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] text-center">
            <span className="text-[10px] text-[var(--ts-text-secondary)] uppercase font-semibold block">Risk Score</span>
            <span
              className="text-xs font-bold font-mono"
              style={{
                color:
                  report.riskScore <= 4
                    ? 'var(--ts-profit)'
                    : report.riskScore <= 6
                    ? '#D97706'
                    : 'var(--ts-loss)',
              }}
            >
              {report.riskScore} / 10
            </span>
          </div>
        </div>
      </div>

      {/* 6 Financial Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Revenue Growth', val: report.financialMetrics.revenueGrowth },
          { label: 'Net Margin', val: report.financialMetrics.netProfitMargin },
          { label: 'Debt / Equity', val: report.financialMetrics.debtToEquity },
          { label: 'ROE', val: report.financialMetrics.roe },
          { label: 'P/E Multiple', val: report.financialMetrics.peRatio },
          { label: 'FII + DII Holding', val: report.financialMetrics.fiiDiiHolding },
        ].map(m => (
          <div
            key={m.label}
            className="p-3 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]"
          >
            <div className="text-[10px] text-[var(--ts-text-secondary)] font-semibold uppercase truncate">
              {m.label}
            </div>
            <div className="text-xs font-bold text-[var(--ts-text-primary)] font-mono mt-1 truncate">
              {m.val}
            </div>
          </div>
        ))}
      </div>

      {/* Forensic Summary */}
      <div className="p-4 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] space-y-1.5">
        <div className="flex items-center gap-2 text-[var(--ts-text-primary)] text-xs font-bold uppercase tracking-wider">
          <FileText className="w-4 h-4 text-[var(--ts-text-secondary)]" />
          <span>{report.companyName} ({report.symbol}) Forensic Audit Summary</span>
        </div>
        <p className="text-xs text-[var(--ts-text-secondary)] leading-relaxed">{langContent.summary}</p>
      </div>

      {/* Green Catalysts vs Red Risks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          className="p-4 rounded-2xl border space-y-2.5"
          style={{
            backgroundColor: 'var(--ts-profit-bg)',
            borderColor: 'var(--ts-profit-border)',
          }}
        >
          <div className="flex items-center gap-2 font-bold text-xs tracking-wide" style={{ color: 'var(--ts-profit)' }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--ts-profit)' }} />
            <span>CATALYSTS & STRENGTHS</span>
          </div>
          <ul className="space-y-2 text-xs text-[var(--ts-text-primary)] leading-relaxed">
            {langContent.greenBullets.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span style={{ color: 'var(--ts-profit)' }} className="shrink-0 mt-0.5">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="p-4 rounded-2xl border space-y-2.5"
          style={{
            backgroundColor: 'var(--ts-loss-bg)',
            borderColor: 'var(--ts-loss-border)',
          }}
        >
          <div className="flex items-center gap-2 font-bold text-xs tracking-wide" style={{ color: 'var(--ts-loss)' }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--ts-loss)' }} />
            <span>FORENSIC RISKS & WATCHPOINTS</span>
          </div>
          <ul className="space-y-2 text-xs text-[var(--ts-text-primary)] leading-relaxed">
            {langContent.redBullets.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span style={{ color: 'var(--ts-loss)' }} className="shrink-0 mt-0.5">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Feature 4: Live News Catalysts & Earnings Warning */}
      <CatalystFeedSection stock={stock} companyName={report.companyName} />
    </div>
  );
};
