"use client";
import { SessionProvider } from "next-auth/react";
import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import Header from './Header';
import { useTripStore } from '@/store/useTripStore';
import { Toaster } from 'react-hot-toast';

const ThemeContext = createContext({ darkMode: false, toggleDarkMode: () => {} });
export const useTheme = () => useContext(ThemeContext);

const emptySubscribe = () => () => {};

export default function Providers({ children }: { children: React.ReactNode }) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try { useTripStore.persist.rehydrate(); } catch (e) { console.warn('Store rehydration failed', e); }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch {}
  };

  return (
    <SessionProvider>
      <ThemeContext.Provider value={{ darkMode, toggleDarkMode }}>
        <Toaster position="bottom-right" toastOptions={{ style: { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' } }} />
        <Header toggleDarkMode={toggleDarkMode} />
        <div className="app-content">
          {mounted ? children : <div className="loading-state">Preparing your next adventure…</div>}
        </div>
      </ThemeContext.Provider>
    </SessionProvider>
  );
}
