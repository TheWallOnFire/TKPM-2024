import { createContext, useContext, useState, useCallback } from 'react';
import en from '../i18n/en';
import vi from '../i18n/vi';

const dictionaries = { en, vi };

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [locale, setLocaleState] = useState(() => {
    return localStorage.getItem('ticketbox_locale') || 'en';
  });

  const setLocale = useCallback((newLocale) => {
    setLocaleState(newLocale);
    localStorage.setItem('ticketbox_locale', newLocale);
  }, []);

  const t = useCallback((key, params) => {
    const dict = dictionaries[locale] || dictionaries.en;
    let text = dict[key] || dictionaries.en[key] || key;
    
    if (params && typeof params === 'object' && !Array.isArray(params)) {
      Object.keys(params).forEach(p => {
        text = text.replace(new RegExp(`\\{\\{${p}\\}\\}`, 'g'), params[p]);
        text = text.replace(new RegExp(`\\{${p}\\}`, 'g'), params[p]);
      });
    } else if (typeof params === 'string' && !dict[key] && !dictionaries.en[key]) {
      // If params is a string, treat it as a fallback string
      text = params;
    }
    
    return text;
  }, [locale]);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'en' ? 'vi' : 'en');
  }, [locale, setLocale]);

  return (
    <LanguageContext.Provider value={{ locale, setLocale, t, toggleLocale }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

export default LanguageContext;
