import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { TradingProvider } from './context/TradingContext';
import { MarketDataProvider } from './context/MarketDataContext';
import { SentinelProvider } from './context/SentinelContext';
import './index.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <MarketDataProvider>
          <TradingProvider>
            <SentinelProvider>
              <App />
            </SentinelProvider>
          </TradingProvider>
        </MarketDataProvider>
      </AuthProvider>
    </ThemeProvider>
  </React.StrictMode>
);
