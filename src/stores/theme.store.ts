import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ThemeState {
  theme: 'light' | 'dark';
  uiLocale: string;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setUiLocale: (locale: string) => void;
}

function applyDomTheme(theme: 'light' | 'dark') {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      uiLocale: 'en',
      setTheme: (theme) => {
        applyDomTheme(theme);
        set({ theme });
      },
      toggleTheme: () => {
        const next = get().theme === 'dark' ? 'light' : 'dark';
        applyDomTheme(next);
        set({ theme: next });
      },
      setUiLocale: (uiLocale) => set({ uiLocale }),
    }),
    {
      name: 'knowmili-theme-storage',
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyDomTheme(state.theme);
        }
      },
    },
  ),
);
