import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

interface AccessibilityContextType {
  fontScale: number;
  highContrast: boolean;
  reducedMotion: boolean;
  setFontScale: (value: number) => void;
  setHighContrast: (value: boolean) => void;
  setReducedMotion: (value: boolean) => void;
}

const AccessibilityContext = createContext<AccessibilityContextType | undefined>(undefined);

const clampScale = (value: number) => Math.min(1.3, Math.max(0.9, value));

export const AccessibilityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [fontScale, setFontScaleState] = useState<number>(() => {
    const raw = localStorage.getItem('a11y:fontScale');
    return raw ? clampScale(Number(raw)) : 1;
  });
  const [highContrast, setHighContrastState] = useState<boolean>(() => localStorage.getItem('a11y:highContrast') === 'true');
  const [reducedMotion, setReducedMotionState] = useState<boolean>(() => localStorage.getItem('a11y:reducedMotion') === 'true');

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontScale * 16}px`;
    localStorage.setItem('a11y:fontScale', String(fontScale));
  }, [fontScale]);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
    localStorage.setItem('a11y:highContrast', String(highContrast));
  }, [highContrast]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reducedMotion);
    localStorage.setItem('a11y:reducedMotion', String(reducedMotion));
  }, [reducedMotion]);

  const value = useMemo(() => ({
    fontScale,
    highContrast,
    reducedMotion,
    setFontScale: (value: number) => setFontScaleState(clampScale(value)),
    setHighContrast: setHighContrastState,
    setReducedMotion: setReducedMotionState,
  }), [fontScale, highContrast, reducedMotion]);

  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>;
};

export const useAccessibility = () => {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error('useAccessibility must be used within AccessibilityProvider');
  return ctx;
};
