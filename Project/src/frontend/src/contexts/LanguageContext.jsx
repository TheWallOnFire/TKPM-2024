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

  const t = useCallback((key) => {
    const dict = dictionaries[locale] || dictionaries.en;
    return dict[key] || dictionaries.en[key] || key;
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
