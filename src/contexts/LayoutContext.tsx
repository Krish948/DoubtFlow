import React, { createContext, useContext, useEffect, useState } from 'react';

type LayoutDensity = 'compact' | 'normal' | 'spacious';

interface LayoutContextType {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  layoutDensity: LayoutDensity;
  setLayoutDensity: (density: LayoutDensity) => void;
  enableAnimations: boolean;
  setEnableAnimations: (enable: boolean) => void;
  enableTransitions: boolean;
  setEnableTransitions: (enable: boolean) => void;
  compactMode: boolean;
  setCompactMode: (compact: boolean) => void;
  resetLayout: () => void;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

const DEFAULT_LAYOUT_STATE = {
  sidebarOpen: true,
  sidebarCollapsed: false,
  layoutDensity: 'normal' as LayoutDensity,
  enableAnimations: true,
  enableTransitions: true,
  compactMode: false,
};

export const useLayout = () => {
  const ctx = useContext(LayoutContext);
  if (!ctx) throw new Error('useLayout must be used within LayoutProvider');
  return ctx;
};

export const LayoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const stored = localStorage.getItem('sidebarOpen');
    return stored ? stored === 'true' : DEFAULT_LAYOUT_STATE.sidebarOpen;
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    const stored = localStorage.getItem('sidebarCollapsed');
    return stored ? stored === 'true' : DEFAULT_LAYOUT_STATE.sidebarCollapsed;
  });

  const [layoutDensity, setLayoutDensity] = useState<LayoutDensity>(() => {
    const stored = localStorage.getItem('layoutDensity');
    return (stored as LayoutDensity) || DEFAULT_LAYOUT_STATE.layoutDensity;
  });

  const [enableAnimations, setEnableAnimations] = useState(() => {
    const stored = localStorage.getItem('enableAnimations');
    if (stored !== null) return stored === 'true';
    return DEFAULT_LAYOUT_STATE.enableAnimations;
  });

  const [enableTransitions, setEnableTransitions] = useState(() => {
    const stored = localStorage.getItem('enableTransitions');
    if (stored !== null) return stored === 'true';
    return DEFAULT_LAYOUT_STATE.enableTransitions;
  });

  const [compactMode, setCompactMode] = useState(() => {
    const stored = localStorage.getItem('compactMode');
    if (stored !== null) return stored === 'true';
    return DEFAULT_LAYOUT_STATE.compactMode;
  });

  // Apply layout settings to DOM
  useEffect(() => {
    const root = document.documentElement;

    // Apply density class
    root.classList.remove('density-compact', 'density-normal', 'density-spacious');
    root.classList.add(`density-${layoutDensity}`);

    // Apply animation setting
    if (!enableAnimations) {
      root.classList.add('no-animations');
    } else {
      root.classList.remove('no-animations');
    }

    if (!enableTransitions) {
      root.classList.add('no-transitions');
    } else {
      root.classList.remove('no-transitions');
    }

    if (compactMode) {
      root.classList.add('compact-mode');
    } else {
      root.classList.remove('compact-mode');
    }

    // Save to localStorage
    localStorage.setItem('sidebarOpen', String(sidebarOpen));
    localStorage.setItem('sidebarCollapsed', String(sidebarCollapsed));
    localStorage.setItem('layoutDensity', layoutDensity);
    localStorage.setItem('enableAnimations', String(enableAnimations));
    localStorage.setItem('enableTransitions', String(enableTransitions));
    localStorage.setItem('compactMode', String(compactMode));
  }, [sidebarOpen, sidebarCollapsed, layoutDensity, enableAnimations, enableTransitions, compactMode]);

  const resetLayout = () => {
    setSidebarOpen(DEFAULT_LAYOUT_STATE.sidebarOpen);
    setSidebarCollapsed(DEFAULT_LAYOUT_STATE.sidebarCollapsed);
    setLayoutDensity(DEFAULT_LAYOUT_STATE.layoutDensity);
    setEnableAnimations(DEFAULT_LAYOUT_STATE.enableAnimations);
    setEnableTransitions(DEFAULT_LAYOUT_STATE.enableTransitions);
    setCompactMode(DEFAULT_LAYOUT_STATE.compactMode);
  };

  return (
    <LayoutContext.Provider
      value={{
        sidebarOpen,
        setSidebarOpen,
        sidebarCollapsed,
        setSidebarCollapsed,
        layoutDensity,
        setLayoutDensity,
        enableAnimations,
        setEnableAnimations,
        enableTransitions,
        setEnableTransitions,
        compactMode,
        setCompactMode,
        resetLayout,
      }}
    >
      {children}
    </LayoutContext.Provider>
  );
};
