import React, { createContext, useContext, useState, useEffect } from 'react';

interface DomainContextType {
  allowedDomains: string[];
  domainRestrictionEnabled: boolean;
  validateEmailDomain: (email: string) => boolean;
  setAllowedDomains: (domains: string[]) => void;
}

const DomainContext = createContext<DomainContextType | undefined>(undefined);

export const useDomain = () => {
  const ctx = useContext(DomainContext);
  if (!ctx) throw new Error('useDomain must be used within DomainProvider');
  return ctx;
};

export const DomainProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [allowedDomains, setAllowedDomains] = useState<string[]>(() => {
    const stored = localStorage.getItem('allowedDomains');
    return stored ? JSON.parse(stored) : ['gmail.com', 'example.com', 'student.edu'];
  });

  const [domainRestrictionEnabled, setDomainRestrictionEnabled] = useState(() => {
    return localStorage.getItem('domainRestrictionEnabled') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('allowedDomains', JSON.stringify(allowedDomains));
  }, [allowedDomains]);

  useEffect(() => {
    localStorage.setItem('domainRestrictionEnabled', String(domainRestrictionEnabled));
  }, [domainRestrictionEnabled]);

  const validateEmailDomain = (email: string): boolean => {
    if (!domainRestrictionEnabled) return true;
    const domain = email.split('@')[1];
    return allowedDomains.includes(domain);
  };

  const handleSetDomains = (domains: string[]) => {
    setAllowedDomains(domains);
  };

  return (
    <DomainContext.Provider
      value={{
        allowedDomains,
        domainRestrictionEnabled,
        validateEmailDomain,
        setAllowedDomains: handleSetDomains,
      }}
    >
      {children}
    </DomainContext.Provider>
  );
};
