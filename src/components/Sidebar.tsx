import React from 'react';
import { MainTab } from './TopBar';
import { useAuth } from '../context/AuthContext';
import { useSentinel } from '../context/SentinelContext';
import { useTheme } from '../context/ThemeContext';
import {
  TrendingUp,
  BarChart2,
  Briefcase,
  FileText,
  Shield,
  Stethoscope,
  Calculator,
  Lock,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
} from 'lucide-react';

interface SidebarProps {
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isCollapsed,
  setIsCollapsed,
}) => {
  const { user, lockApp, logout } = useAuth();
  const { threatLevel, recentTradeCount15m } = useSentinel();
  const { isDark, toggleTheme } = useTheme();

  const navItems = [
    {
      id: 'TRADING' as MainTab,
      label: 'Trading Terminal',
      icon: BarChart2,
      badge: 'LIVE',
    },
    {
      id: 'ANNUAL_REPORT' as MainTab,
      label: 'Annual Report AI',
      icon: FileText,
      badge: 'Audit',
    },
    {
      id: 'SENTINEL' as MainTab,
      label: 'Overtrading Sentinel',
      icon: Shield,
      badge: threatLevel === 'DANGER' ? 'ALERT' : recentTradeCount15m > 0 ? String(recentTradeCount15m) : undefined,
      isDanger: threatLevel === 'DANGER',
    },
    {
      id: 'AI_CHAT_POSTMORTEM' as MainTab,
      label: 'AI Chat & Autopsy',
      icon: Stethoscope,
    },
    {
      id: 'RISK_CALC' as MainTab,
      label: 'Risk Calculator',
      icon: Calculator,
    },
    {
      id: 'PROFILE' as MainTab,
      label: 'Profile & Settings',
      icon: Briefcase,
    },
  ];

  return (
    <aside
      className={`fixed top-0 bottom-0 left-0 z-40 ts-nav-dock border-y-0 border-l-0 flex flex-col justify-between transition-all duration-300 ${
        isCollapsed ? 'w-[72px]' : 'w-60'
      }`}
    >
      {/* Top Brand Logo & Collapse */}
      <div>
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-[var(--ts-border-subtle)]">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center shrink-0 shadow-sm">
              <TrendingUp className="w-4 h-4 stroke-[2.5]" />
            </div>
            {!isCollapsed && (
              <div className="leading-tight truncate">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm tracking-tight text-[var(--ts-text-primary)]">TradeSense</span>
                  <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)] font-mono font-bold">
                    PRO
                  </span>
                </div>
                <div className="text-[10px] text-[var(--ts-text-secondary)] truncate">Swiss Terminal</div>
              </div>
            )}
          </div>

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 rounded-full text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)] hover:bg-[var(--ts-bg-surface-muted)] transition"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="p-2.5 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-full text-xs font-medium transition-all group relative ${
                  isActive
                    ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] font-semibold shadow-sm'
                    : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)] hover:bg-[var(--ts-bg-surface-muted)]'
                } ${isCollapsed ? 'justify-center px-0' : ''}`}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />

                {!isCollapsed && (
                  <div className="flex-1 flex items-center justify-between truncate text-left">
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span
                        className={`text-[10px] px-2 py-0.2 rounded-full font-mono font-bold ${
                          item.isDanger
                            ? 'bg-rose-500 text-white animate-pulse'
                            : isActive
                            ? 'bg-white/20 text-current dark:bg-black/15'
                            : 'bg-[var(--ts-pill-bg)] text-[var(--ts-text-secondary)]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                )}

                {isCollapsed && (
                  <div className="absolute left-full ml-3 px-2.5 py-1 bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] text-xs font-semibold rounded-full shadow-lg whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition z-50">
                    {item.label}
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Theme Switch + User Profile & Lock Terminal */}
      <div className="p-2.5 border-t border-[var(--ts-border-subtle)] space-y-2">
        <button
          onClick={e => toggleTheme(e)}
          className={`w-full py-2 px-3 rounded-full ts-btn-secondary text-xs font-semibold flex items-center gap-2 ${
            isCollapsed ? 'justify-center px-0' : 'justify-between'
          }`}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          <span className="flex items-center gap-2">
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {!isCollapsed && <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>}
          </span>
        </button>

        {user && (
          <div className="space-y-1.5">
            {!isCollapsed && (
              <div className="flex items-center gap-2.5 p-2 rounded-2xl bg-[var(--ts-bg-surface-muted)] border border-[var(--ts-border-subtle)]">
                <div className="w-7 h-7 rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center font-bold text-[11px] shrink-0">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-[var(--ts-text-primary)] truncate">{user.name}</div>
                  <div className="text-[10px] text-[var(--ts-text-secondary)] truncate">{user.email}</div>
                </div>
              </div>
            )}

            <div className="flex gap-1.5">
              <button
                onClick={lockApp}
                className={`py-2 px-2.5 rounded-full ts-btn-secondary text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  isCollapsed ? 'w-full' : 'flex-1'
                }`}
                title="Lock Terminal"
              >
                <Lock className="w-3.5 h-3.5" />
                {!isCollapsed && <span>Lock</span>}
              </button>

              {!isCollapsed && (
                <button
                  onClick={logout}
                  className="py-2 px-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  style={{
                    backgroundColor: 'var(--ts-loss-bg)',
                    color: 'var(--ts-loss)',
                  }}
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Exit</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
