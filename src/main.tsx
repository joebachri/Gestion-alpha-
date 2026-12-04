import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

const isDesktopElectron = Boolean(
  typeof window !== 'undefined' &&
    (window as unknown as { desktopPc?: { isDesktopPc?: boolean } }).desktopPc?.isDesktopPc
);

if (!Capacitor.isNativePlatform() && !isDesktopElectron) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
