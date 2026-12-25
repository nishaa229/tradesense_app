import React from 'react';
import { MainTab } from './TopBar';
import { BarChart2, History, FileText, Stethoscope, Calculator, User } from 'lucide-react';
import { useTrading } from '../context/TradingContext';
import { useAuth } from '../context/AuthContext';

interface MobileNavProps {
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ activeTab, setActiveTab }) => {
  const { positions } = useTrading();
  const { isLocked, isAuthModalOpen, user } = useAuth();

  if (isLocked || isAuthModalOpen || !user) {
    return null;
  }

  const items: { id: MainTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'TRADING', label: 'Trade', icon: BarChart2 },
    { id: 'HISTORY', label: 'History', icon: History },
    { id: 'ANNUAL_REPORT', label: 'Reports', icon: FileText },
    { id: 'AI_CHAT_POSTMORTEM', label: 'AI Studio', icon: Stethoscope },
    { id: 'RISK_CALC', label: 'Risk', icon: Calculator },
    { id: 'PROFILE', label: 'Profile', icon: User },
  ];

  return (
    <nav className="lg:hidden fixed bottom-2 left-2.5 right-2.5 z-50 ts-nav-dock rounded-full px-1.5 py-1.5 flex justify-around items-center">
      {items.map(item => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`relative flex flex-col items-center justify-center px-2.5 py-1.5 rounded-full transition-all ${
              isActive
                ? 'bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] font-bold shadow-sm'
                : 'text-[var(--ts-text-secondary)] hover:text-[var(--ts-text-primary)]'
            }`}
          >
            <Icon className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] leading-none">{item.label}</span>
            {item.id === 'HISTORY' && positions.length > 0 && (
              <span className="min-w-[14px] h-[14px] px-1 rounded-full bg-emerald-500 text-white text-[8px] font-mono font-bold flex items-center justify-center absolute top-0.5 right-1">
                {positions.length}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
