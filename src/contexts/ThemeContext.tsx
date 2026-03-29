import React, { createContext, useContext, useEffect, useState } from 'react';

type ThemeMode = 'light' | 'dark' | 'auto';
type ColorScheme = 'blue' | 'purple' | 'emerald' | 'custom';
type FontSize = 'sm' | 'base' | 'lg' | 'xl';

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: () => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  colorScheme: ColorScheme;
  setColorScheme: (scheme: ColorScheme) => void;
  fontSize: FontSize;
  setFontSize: (size: FontSize) => void;
  accentColor: string;
  setAccentColor: (color: string) => void;
  borderRadius: 'sm' | 'md' | 'lg' | 'full';
  setBorderRadius: (radius: 'sm' | 'md' | 'lg' | 'full') => void;
  resetTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const DEFAULT_THEME_STATE = {
  theme: 'auto' as ThemeMode,
  colorScheme: 'blue' as ColorScheme,
  fontSize: 'base' as FontSize,
  accentColor: 'hsl(200 82% 42%)',
  borderRadius: 'md' as const,
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const stored = localStorage.getItem('themeMode');
    return (stored as ThemeMode) || DEFAULT_THEME_STATE.theme;
  });

  const [colorScheme, setColorScheme] = useState<ColorScheme>(() => {
    const stored = localStorage.getItem('colorScheme');
    return (stored as ColorScheme) || DEFAULT_THEME_STATE.colorScheme;
  });

  const [fontSize, setFontSize] = useState<FontSize>(() => {
    const stored = localStorage.getItem('fontSize');
    return (stored as FontSize) || DEFAULT_THEME_STATE.fontSize;
  });

  const [accentColor, setAccentColor] = useState<string>(() => {
    return localStorage.getItem('accentColor') || DEFAULT_THEME_STATE.accentColor;
  });

  const [borderRadius, setBorderRadius] = useState<'sm' | 'md' | 'lg' | 'full'>(() => {
    const stored = localStorage.getItem('borderRadius');
    return (stored as any) || DEFAULT_THEME_STATE.borderRadius;
  });

  const [isDark, setIsDark] = useState(false);

  // Determine actual theme based on 'auto' preference
  useEffect(() => {
    const shouldBeDark = theme === 'auto'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : theme === 'dark';
    setIsDark(shouldBeDark);
  }, [theme]);

  // Apply theme and styles to DOM
  useEffect(() => {
    const root = document.documentElement;
    
    // Apply dark/light class
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    // Apply color scheme class
    root.classList.remove('color-blue', 'color-purple', 'color-emerald', 'color-custom');
    root.classList.add(`color-${colorScheme}`);

    // Apply font size class
    root.classList.remove('font-sm', 'font-base', 'font-lg', 'font-xl');
    root.classList.add(`font-${fontSize}`);

    // Apply border radius class
    root.classList.remove('radius-sm', 'radius-md', 'radius-lg', 'radius-full');
    root.classList.add(`radius-${borderRadius}`);

    // Apply accent color
    root.style.setProperty('--accent-custom', accentColor);

    // Save to localStorage
    localStorage.setItem('themeMode', theme);
    localStorage.setItem('colorScheme', colorScheme);
    localStorage.setItem('fontSize', fontSize);
    localStorage.setItem('accentColor', accentColor);
    localStorage.setItem('borderRadius', borderRadius);
  }, [isDark, colorScheme, fontSize, accentColor, borderRadius, theme]);

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  const resetTheme = () => {
    setTheme(DEFAULT_THEME_STATE.theme);
    setColorScheme(DEFAULT_THEME_STATE.colorScheme);
    setFontSize(DEFAULT_THEME_STATE.fontSize);
    setAccentColor(DEFAULT_THEME_STATE.accentColor);
    setBorderRadius(DEFAULT_THEME_STATE.borderRadius);
  };

  return (
    <ThemeContext.Provider
      value={{
        isDark,
        toggleTheme,
        theme,
        setTheme,
        colorScheme,
        setColorScheme,
        fontSize,
        setFontSize,
        accentColor,
        setAccentColor,
        borderRadius,
        setBorderRadius,
        resetTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};
