import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { AppLanguage } from '@/domain/models/settings';
import ar from './locales/ar.json';
import en from './locales/en.json';

export function getLanguageDirection(language: AppLanguage): 'ltr' | 'rtl' {
  return language === 'ar' ? 'rtl' : 'ltr';
}

export const i18nResources = {
  en: { translation: en },
  ar: { translation: ar },
} as const;

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: i18nResources,
    lng: 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });
}

export default i18n;
