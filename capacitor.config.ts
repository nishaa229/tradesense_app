import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tradesense.app',
  appName: 'TradeSense Pro',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
