import React, { useState, useMemo, useEffect } from 'react';
import { AnnualReportAnalysis, Language, Stock } from '../../types';
import { apiAnalyzeDocument, apiAnalyzeReport } from '../../services/aiApi';
import { useMarketData } from '../../context/MarketDataContext';
import { CatalystFeedSection } from './CatalystFeedSection';
import { FileText, Upload, Sparkles, CheckCircle2, AlertTriangle, Globe, BarChart2, ShieldCheck, ArrowRight, Search, Building, Loader2, RefreshCw, Newspaper } from 'lucide-react';
import { searchAllIndianStocks, fetchStockAsEntity, YahooSearchResultItem } from '../../services/yfinanceService';

export const ReportAnalyzer: React.FC = () => {
  const { stocks, selectedStock, addOrSelectDynamicStock } = useMarketData();
  const [selectedStockKey, setSelectedStockKey] = useState<string>(
    () => selectedStock?.symbol?.toUpperCase() || 'TATAMOTORS'
  );
  const [currentLanguage, setCurrentLanguage] = useState<Language>('en'); // Default English
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [customAnalysis, setCustomAnalysis] = useState<AnnualReportAnalysis | null>(null);
  const [pastedText, setPastedText] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [remoteAnalysis, setRemoteAnalysis] = useState<AnnualReportAnalysis | null>(null);
  const [isReportLoading, setIsReportLoading] = useState<boolean>(true);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportNonce, setReportNonce] = useState<number>(0);
  const [mobileTab, setMobileTab] = useState<'REPORT' | 'SELECT' | 'UPLOAD' | 'CATALYSTS'>('REPORT');

  // Online search state for discovering all NSE & BSE companies
  const [onlineResults, setOnlineResults] = useState<YahooSearchResultItem[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState<boolean>(false);
  const [isFetchingStock, setIsFetchingStock] = useState<string | null>(null);

  // Search online via Yahoo Finance for any company requested
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setOnlineResults([]);
      setIsSearchingOnline(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingOnline(true);
      try {
        const results = await searchAllIndianStocks(q);
        const existingKeys = new Set(stocks.map(s => s.symbol.toUpperCase()));
        const unique = results.filter(r => !existingKeys.has(r.symbol.toUpperCase()));
        setOnlineResults(unique);
      } catch {
        setOnlineResults([]);
      } finally {
        setIsSearchingOnline(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [searchQuery, stocks]);

  // Active matched stock from live context
  const matchedStock = stocks.find(s => s.symbol.toUpperCase() === selectedStockKey.toUpperCase());

  // Dynamic stock entity passed to Feature 4 News Catalyst & Earnings Warning feed
  const catalystTargetStock: Stock = useMemo(() => {
    if (matchedStock) return matchedStock;
    return {
      symbol: selectedStockKey,
      name: `${selectedStockKey} Ltd`,
      exchange: 'NSE',
      sector: 'NSE / BSE Equity',
      currentPrice: 500,
      previousClose: 500,
      dayHigh: 505,
      dayLow: 495,
      volume: 1000000,
      change: 0,
      changePercent: 0,
      marketCap: 'NSE Equity',
      peRatio: 24,
      week52High: 620,
      week52Low: 410,
      candles: [],
    };
  }, [matchedStock, selectedStockKey]);

  // Fetch dynamic company report & green/red flags from backend API
  useEffect(() => {
    if (customAnalysis) return;
    let cancelled = false;
    setIsReportLoading(true);
    setReportError(null);

    apiAnalyzeReport({
      symbol: selectedStockKey,
      stock: matchedStock,
    })
      .then(analysis => {
        if (cancelled) return;
        setRemoteAnalysis(analysis);
        setIsReportLoading(false);
      })
      .catch(err => {
        if (cancelled) return;
        setReportError(err instanceof Error ? err.message : 'Unable to load dynamic company report.');
        setIsReportLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedStockKey, matchedStock?.symbol, customAnalysis, reportNonce]);

  const activeAnalysis: AnnualReportAnalysis | null = customAnalysis || remoteAnalysis;
  const section = activeAnalysis?.languages[currentLanguage] || activeAnalysis?.languages['en'];

  // Local stocks filtered
  const filteredLocalStocks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return stocks;
    return stocks.filter(s => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.sector.toLowerCase().includes(q));
  }, [searchQuery, stocks]);

  const extractDocumentText = async (file: File): Promise<string> => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';

    if (ext === 'csv') {
      const rawCsv = await file.text();
      const lines = rawCsv
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);
      if (lines.length <= 1) return rawCsv;
      const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim());
      return lines
        .slice(1, 160)
        .map(row => {
          const cols = row.split(',').map(c => c.replace(/^"|"$/g, '').trim());
          return headers.map((h, i) => `${h || `Col${i + 1}`}: ${cols[i] || ''}`).join(' | ');
        })
        .join('\n');
    }

    if (ext === 'pdf') {
      const buffer = await file.arrayBuffer();
      const latin = new TextDecoder('latin1').decode(buffer);
      // Extract PDF text string literals (...) while ignoring binary streams
      const extractedChunks: string[] = [];
      const literalRegex = /\(([^()\\]{3,160}|(?:\\.|[^()\\]){3,160})\)\s*(?:Tj|TJ|')/g;
      let match: RegExpExecArray | null;
      while ((match = literalRegex.exec(latin)) !== null && extractedChunks.length < 4000) {
        const cleaned = match[1]
          .replace(/\\([()\\])/g, '$1')
          .replace(/\\[nrt]/g, ' ')
          .replace(/[^\x20-\x7E]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (cleaned.length >= 2 && /[A-Za-z0-9₹%]/.test(cleaned)) {
          extractedChunks.push(cleaned);
        }
      }

      if (extractedChunks.length >= 8) {
        return extractedChunks.join(' ');
      }

      // Fallback for compressed/unstructured PDFs: salvage readable ASCII sequences
      const asciiRuns = latin.match(/[A-Za-z0-9₹$.,:%()\-/& ]{6,}/g) || [];
      const readableRuns = asciiRuns
        .map(r => r.trim())
        .filter(r => /[A-Za-z]{3,}/.test(r) && !/^(obj|endobj|stream|endstream|xref|trailer|FlateDecode)$/i.test(r));
      return readableRuns.slice(0, 1200).join('\n') || file.name;
    }

    // Plain text / Markdown / Doc
    const raw = await file.text();
    const printable = raw.replace(/[^\x09\x0A\x0D\x20-\x7E\u0900-\u0D7F]/g, ' ').replace(/\s{3,}/g, ' ');
    return printable.trim() || file.name;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFileName(file.name);
    setUploadError(null);
    setIsAnalyzing(true);

    try {
      const extracted = await extractDocumentText(file);
      if (!extracted || extracted.trim().length < 4) {
        setUploadError('Could not extract readable text from this file. Try a text-based PDF, CSV, or paste excerpts.');
        setIsAnalyzing(false);
        return;
      }
      const result = await apiAnalyzeDocument({ text: extracted, fileName: file.name });
      setCustomAnalysis(result);
      setMobileTab('REPORT');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to analyze document via backend API.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handlePasteAnalyze = async () => {
    if (!pastedText.trim()) return;
    setUploadError(null);
    setFileName('Pasted Annual Report Excerpt');
    setIsAnalyzing(true);
    try {
      const result = await apiAnalyzeDocument({
        text: pastedText,
        fileName: 'Pasted Annual Report Excerpt',
      });
      setCustomAnalysis(result);
      setMobileTab('REPORT');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to analyze pasted text via backend API.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectLocalCompany = (symbol: string) => {
    setCustomAnalysis(null);
    setFileName('');
    setUploadError(null);
    setSelectedStockKey(symbol.toUpperCase());
    setMobileTab('REPORT');
  };

  const handleSelectOnlineCompany = async (item: YahooSearchResultItem) => {
    setIsFetchingStock(item.symbol);
    setUploadError(null);
    try {
      const stockEntity = await fetchStockAsEntity(item);
      addOrSelectDynamicStock(stockEntity);
      setCustomAnalysis(null);
      setFileName('');
      setSelectedStockKey(stockEntity.symbol.toUpperCase());
      setSearchQuery('');
      setOnlineResults([]);
      setMobileTab('REPORT');
    } catch (err) {
      console.error('Error fetching online stock:', err);
    } finally {
      setIsFetchingStock(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Swiss Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ts-text-primary)] tracking-tight">
            Reports &amp; Audits
          </h1>
          <p className="text-xs text-[var(--ts-text-secondary)] mt-0.5 max-w-2xl">
            Live audited financial metrics, operational ratios, and forensic catalysts vs. risks for NSE &amp; BSE companies.
          </p>
        </div>

        {/* 3-Language Switcher Pill */}
        <div className="ts-nav-dock p-1 rounded-full flex items-center gap-0.5 shrink-0 w-fit">
          <Globe className="w-3.5 h-3.5 text-[var(--ts-text-secondary)] ml-2 mr-1" />
          <button
            onClick={() => setCurrentLanguage('en')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
              currentLanguage === 'en'
                ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
            }`}
          >
            English
          </button>
          <button
            onClick={() => setCurrentLanguage('hi')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
              currentLanguage === 'hi'
                ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
            }`}
          >
            हिंदी
          </button>
          <button
            onClick={() => setCurrentLanguage('gu')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
              currentLanguage === 'gu'
                ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
                : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
            }`}
          >
            ગુજરાતી
          </button>
        </div>
      </div>

      {/* Mobile Segmented Switcher (lg:hidden) */}
      <div className="lg:hidden ts-nav-dock p-1 rounded-full grid grid-cols-4 gap-1 text-center font-semibold text-xs">
        <button
          onClick={() => setMobileTab('REPORT')}
          className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1 ${
            mobileTab === 'REPORT'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span className="text-[11px]">Audit</span>
        </button>
        <button
          onClick={() => setMobileTab('SELECT')}
          className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1 ${
            mobileTab === 'SELECT'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          <span className="text-[11px]">Search</span>
        </button>
        <button
          onClick={() => setMobileTab('UPLOAD')}
          className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1 ${
            mobileTab === 'UPLOAD'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="text-[11px]">Upload</span>
        </button>
        <button
          onClick={() => setMobileTab('CATALYSTS')}
          className={`py-2 px-1 rounded-full transition-all flex items-center justify-center gap-1 ${
            mobileTab === 'CATALYSTS'
              ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] shadow-sm'
              : 'text-[var(--ts-text-secondary)]'
          }`}
        >
          <Newspaper className="w-3.5 h-3.5" />
          <span className="text-[11px]">Catalysts</span>
        </button>
      </div>

      {/* Mobile News Catalysts & Earnings Watch Drawer/Tab */}
      {mobileTab === 'CATALYSTS' && (
        <div className="lg:hidden ts-card rounded-[20px] p-4 ts-enter">
          <CatalystFeedSection stock={catalystTargetStock} companyName={activeAnalysis?.companyName || catalystTargetStock.name} />
        </div>
      )}

      {/* 1. Company Selector & Upload Grid */}
      <div className={`${mobileTab === 'SELECT' ? 'block' : 'hidden'} lg:block`}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
          {/* Company Watchlist */}
          <div className="ts-card rounded-[20px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-[var(--ts-text-primary)] flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-[var(--ts-text-secondary)]" />
                <span>Select Company</span>
              </div>
              <span className="text-[10px] font-mono text-[var(--ts-text-secondary)] bg-[var(--ts-pill-bg)] px-2.5 py-0.5 rounded-full font-semibold">
                Live Audits
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--ts-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search NSE/BSE (Tata, Suzlon, MRF)..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full ts-input rounded-full pl-9 pr-8 py-2 text-xs"
              />
              {isSearchingOnline && (
                <Loader2 className="w-3.5 h-3.5 text-[var(--ts-text-secondary)] absolute right-3 top-1/2 -translate-y-1/2 animate-spin" />
              )}
            </div>

            <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
              {onlineResults.length > 0 && (
                <div className="pb-2">
                  <div className="text-[10px] font-bold text-[var(--ts-text-secondary)] px-1 py-1 uppercase tracking-wider flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    <span>Discover ({onlineResults.length})</span>
                  </div>
                  {onlineResults.map(item => (
                    <button
                      key={item.rawSymbol}
                      onClick={() => handleSelectOnlineCompany(item)}
                      disabled={isFetchingStock === item.symbol}
                      className="w-full p-2.5 rounded-2xl text-left transition flex items-center justify-between bg-[var(--ts-bg-surface-muted)] hover:border-[var(--ts-border-strong)] border border-[var(--ts-border-subtle)] my-1"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-bold text-xs text-[var(--ts-text-primary)] font-mono truncate">
                          {item.symbol}
                        </div>
                        <div className="text-[10px] text-[var(--ts-text-secondary)] truncate">{item.name}</div>
                      </div>
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full ts-btn-primary font-mono font-bold shrink-0">
                        {isFetchingStock === item.symbol ? 'Loading...' : '+ Load'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {filteredLocalStocks.map(s => {
                const isSelected = !customAnalysis && selectedStockKey.toUpperCase() === s.symbol.toUpperCase();
                return (
                  <button
                    key={s.symbol}
                    onClick={() => handleSelectLocalCompany(s.symbol)}
                    className={`w-full p-2.5 rounded-2xl text-left transition flex items-center justify-between border ${
                      isSelected
                        ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] border-transparent shadow-sm'
                        : 'bg-[var(--ts-bg-surface-muted)] border-[var(--ts-border-subtle)] text-[var(--ts-text-primary)] hover:border-[var(--ts-border-strong)]'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-bold text-xs truncate">{s.name}</div>
                      <div className={`text-[10px] font-mono truncate ${isSelected ? 'opacity-75' : 'text-[var(--ts-text-secondary)]'}`}>
                        {s.symbol} • {s.exchange} • {s.sector}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono">
                      <div className="text-xs font-bold">₹{s.currentPrice.toFixed(2)}</div>
                    </div>
                  </button>
                );
              })}

              {filteredLocalStocks.length === 0 && onlineResults.length === 0 && !isSearchingOnline && (
                <div className="text-center py-6 text-xs text-[var(--ts-text-secondary)]">
                  No matching companies found.
                </div>
              )}
            </div>
          </div>

          {/* Desktop Upload / Paste Text */}
          <div className="hidden lg:block lg:col-span-2 ts-card rounded-[20px] p-4 space-y-3">
            <div className="flex justify-between items-center">
              <div className="text-xs font-bold text-[var(--ts-text-primary)] flex items-center gap-2">
                <Upload className="w-4 h-4 text-[var(--ts-text-secondary)]" />
                <span>Upload Company Annual Report / Financial Document</span>
              </div>
              {customAnalysis && (
                <button
                  onClick={() => {
                    setCustomAnalysis(null);
                    setFileName('');
                    setUploadError(null);
                  }}
                  className="text-[11px] font-semibold text-[var(--ts-text-primary)] hover:underline flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Back to Live Reports
                </button>
              )}
            </div>

            {uploadError && (
              <div className="text-[11px] font-medium px-3 py-2 rounded-xl border border-[var(--ts-loss)]/30 bg-[var(--ts-loss-soft)] text-[var(--ts-loss)]">
                {uploadError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 h-[calc(100%-2.25rem)]">
              <label className="border-2 border-dashed border-[var(--ts-border-strong)] hover:border-[var(--ts-text-primary)] rounded-2xl p-5 flex flex-col items-center justify-center cursor-pointer transition bg-[var(--ts-bg-surface-muted)] group">
                <FileText className="w-7 h-7 text-[var(--ts-text-secondary)] group-hover:text-[var(--ts-text-primary)] transition mb-2" />
                <span className="text-xs font-bold text-[var(--ts-text-primary)] text-center">
                  {fileName ? fileName : 'Upload PDF / CSV / Text Report'}
                </span>
                <span className="text-[10px] text-[var(--ts-text-secondary)] mt-1 text-center">
                  Instant extraction of Revenue, ROE, Debt &amp; Risk Scores
                </span>
                <input
                  type="file"
                  accept=".pdf,.txt,.csv,.md,.doc,.docx"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <div className="flex flex-col justify-between space-y-2.5">
                <textarea
                  placeholder="Or paste annual report excerpts / chairman statement / auditor notes..."
                  value={pastedText}
                  onChange={e => setPastedText(e.target.value)}
                  rows={5}
                  className="w-full flex-1 ts-input rounded-2xl p-3 text-xs resize-none"
                />
                <button
                  onClick={handlePasteAnalyze}
                  disabled={!pastedText.trim() || isAnalyzing}
                  className="w-full py-2.5 rounded-full ts-btn-primary disabled:opacity-40 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Analyzing Document...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Run Forensic Analysis</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Mobile Upload Block */}
      <div className={`${mobileTab === 'UPLOAD' ? 'block' : 'hidden'} lg:hidden`}>
        <div className="ts-card rounded-[20px] p-4 space-y-3">
          <div className="flex justify-between items-center">
            <div className="text-xs font-bold text-[var(--ts-text-primary)] flex items-center gap-2">
              <Upload className="w-4 h-4 text-[var(--ts-text-secondary)]" />
              <span>Upload Annual Report / Excerpt</span>
            </div>
            {customAnalysis && (
              <button
                onClick={() => {
                  setCustomAnalysis(null);
                  setFileName('');
                  setUploadError(null);
                  setMobileTab('REPORT');
                }}
                className="text-[11px] font-semibold text-[var(--ts-text-primary)] hover:underline flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Back to Live
              </button>
            )}
          </div>

          {uploadError && (
            <div className="text-[11px] font-medium px-3 py-2 rounded-xl border border-[var(--ts-loss)]/30 bg-[var(--ts-loss-soft)] text-[var(--ts-loss)]">
              {uploadError}
            </div>
          )}

          <div className="space-y-3">
            <label className="border-2 border-dashed border-[var(--ts-border-strong)] rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer transition bg-[var(--ts-bg-surface-muted)]">
              <FileText className="w-7 h-7 text-[var(--ts-text-secondary)] mb-2" />
              <span className="text-xs font-bold text-[var(--ts-text-primary)]">
                {fileName ? fileName : 'Upload PDF / CSV / Text Report'}
              </span>
              <span className="text-[10px] text-[var(--ts-text-secondary)] mt-0.5 text-center">
                Instant AI extraction of Revenue, ROE &amp; Risk
              </span>
              <input
                type="file"
                accept=".pdf,.txt,.csv,.md,.doc,.docx"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <textarea
              placeholder="Or paste annual report excerpts..."
              value={pastedText}
              onChange={e => setPastedText(e.target.value)}
              rows={3}
              className="w-full ts-input rounded-2xl p-3 text-xs resize-none"
            />
            <button
              onClick={handlePasteAnalyze}
              disabled={!pastedText.trim() || isAnalyzing}
              className="w-full py-2.5 rounded-full ts-btn-primary disabled:opacity-40 font-bold text-xs flex items-center justify-center gap-1.5"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Run Forensic Analysis</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 3. Main Analysis Display */}
      <div className={`${mobileTab === 'REPORT' ? 'block' : 'hidden'} lg:block`}>
        {isReportLoading && !customAnalysis ? (
          <div className="ts-card rounded-[20px] p-8 flex flex-col items-center justify-center gap-3 text-xs text-[var(--ts-text-secondary)]">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--ts-text-primary)]" />
            <span>Running live financial &amp; forensic flag analysis for {selectedStockKey}...</span>
          </div>
        ) : reportError && !activeAnalysis ? (
          <div className="ts-card rounded-[20px] p-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[var(--ts-loss)]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{reportError}</span>
            </div>
            <button
              onClick={() => setReportNonce(n => n + 1)}
              className="px-4 py-2 rounded-full ts-btn-primary text-xs font-bold shrink-0"
            >
              Retry Analysis
            </button>
          </div>
        ) : activeAnalysis && section ? (
        <div className="ts-card rounded-[20px] p-4 sm:p-6 space-y-5">
          {/* Header Row with Obsidian Hero Verdict Card */}
          <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-[var(--ts-border-subtle)] gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center font-bold text-sm shrink-0">
                {activeAnalysis.symbol.substring(0, 2)}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg sm:text-xl font-bold text-[var(--ts-text-primary)] tracking-tight">
                    {activeAnalysis.companyName}
                  </h3>
                  <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)]">
                    {activeAnalysis.symbol}
                  </span>
                  {customAnalysis && (
                    <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--ts-profit-soft)] text-[var(--ts-profit)] border border-[var(--ts-profit)]/20">
                      Parsed Document{fileName ? `: ${fileName}` : ''}
                    </span>
                  )}
                </div>
                <div className="text-xs text-[var(--ts-text-secondary)] font-mono mt-0.5">
                  {activeAnalysis.fiscalYear} • {activeAnalysis.sector}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Obsidian Contrast Verdict Card */}
              <div className="ts-hero-card rounded-2xl px-4 py-2 text-center">
                <span className="text-[10px] text-[var(--ts-text-on-hero-muted)] uppercase font-semibold block">
                  Market Verdict
                </span>
                <span
                  className="text-sm font-bold font-mono"
                  style={{
                    color: activeAnalysis.marketVerdict.includes('BUY')
                      ? '#4ADE80'
                      : activeAnalysis.marketVerdict.includes('HOLD')
                      ? '#FBBF24'
                      : '#F87171',
                  }}
                >
                  {activeAnalysis.marketVerdict}
                </span>
              </div>

              {/* Risk Score Card */}
              <div className="bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] rounded-2xl px-4 py-2 text-center">
                <span className="text-[10px] text-[var(--ts-text-secondary)] uppercase font-semibold block">
                  Forensic Risk
                </span>
                <span
                  className="text-sm font-bold font-mono"
                  style={{
                    color:
                      activeAnalysis.riskScore <= 4
                        ? 'var(--ts-profit)'
                        : activeAnalysis.riskScore <= 6
                        ? '#D97706'
                        : 'var(--ts-loss)',
                  }}
                >
                  {activeAnalysis.riskScore} / 10 (
                  {activeAnalysis.riskScore <= 4
                    ? 'Low'
                    : activeAnalysis.riskScore <= 6
                    ? 'Moderate'
                    : 'High'}
                  )
                </span>
              </div>
            </div>
          </div>

          {/* 6 Financial Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {Object.entries(activeAnalysis.financialMetrics).map(([key, val]) => {
              const labels: Record<string, string> = {
                revenueGrowth: 'Revenue Growth',
                netProfitMargin: 'PAT / Net Margin',
                debtToEquity: 'Debt / Equity',
                roe: 'Return on Equity',
                peRatio: 'P/E Multiple',
                fiiDiiHolding: 'FII + DII Holding',
              };
              return (
                <div
                  key={key}
                  className="bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] rounded-2xl p-3 space-y-1"
                >
                  <span className="text-[10px] text-[var(--ts-text-secondary)] block truncate uppercase font-semibold">
                    {labels[key] || key}
                  </span>
                  <span className="text-xs font-bold text-[var(--ts-text-primary)] font-mono block truncate">
                    {val}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Executive Summary */}
          <div className="bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)] rounded-2xl p-4 space-y-1.5">
            <div className="text-xs font-bold text-[var(--ts-text-primary)] uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--ts-text-secondary)]" />
              <span>{section.title}</span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--ts-text-secondary)] leading-relaxed">
              {section.summary}
            </p>
          </div>

          {/* Green Catalysts vs Red Risks */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className="rounded-2xl p-4 sm:p-5 border space-y-3"
              style={{
                backgroundColor: 'var(--ts-profit-bg)',
                borderColor: 'var(--ts-profit-border)',
              }}
            >
              <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: 'var(--ts-profit-border)' }}>
                <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--ts-profit)' }} />
                <h4 className="font-bold text-xs sm:text-sm uppercase tracking-wide" style={{ color: 'var(--ts-profit)' }}>
                  Green Flags &amp; Catalysts
                </h4>
              </div>
              <ul className="space-y-2">
                {section.greenBullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-[var(--ts-text-primary)] leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0 mt-1.5" style={{ backgroundColor: 'var(--ts-profit)' }} />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div
              className="rounded-2xl p-4 sm:p-5 border space-y-3"
              style={{
                backgroundColor: 'var(--ts-loss-bg)',
                borderColor: 'var(--ts-loss-border)',
              }}
            >
              <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: 'var(--ts-loss-border)' }}>
                <AlertTriangle className="w-4 h-4" style={{ color: 'var(--ts-loss)' }} />
                <h4 className="font-bold text-xs sm:text-sm uppercase tracking-wide" style={{ color: 'var(--ts-loss)' }}>
                  Red Flags &amp; Forensic Risks
                </h4>
              </div>
              <ul className="space-y-2">
                {section.redBullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-[var(--ts-text-primary)] leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0 mt-1.5" style={{ backgroundColor: 'var(--ts-loss)' }} />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Feature 4: Dynamic News Catalyst & Earnings Warning (Desktop inline; Mobile via Catalysts tab) */}
          <div className="hidden lg:block">
            <CatalystFeedSection stock={catalystTargetStock} companyName={activeAnalysis.companyName} />
          </div>
        </div>
        ) : null}
      </div>
    </div>
  );
};
