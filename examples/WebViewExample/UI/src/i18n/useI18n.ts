import { invoke } from '@dalamud-dr/webview';
import { useDalamudChannel } from '@dalamud-dr/webview/react';
import { type Locale, MESSAGES, type TranslationDict } from './messages';

function detectFallbackLocale(): Locale {
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('zh')) {
    return 'zh-CN';
  }
  return 'en-US';
}

export function useI18n(): {
  locale: Locale;
  t: TranslationDict;
  setLocale: (next: Locale) => void;
} {
  const fallback = detectFallbackLocale();
  const state = useDalamudChannel<{ locale?: string }>('example.locale', {
    initialValue: { locale: fallback },
  });

  const locale: Locale = state?.locale === 'zh-CN' || state?.locale === 'en-US'
    ? state.locale
    : fallback;

  const setLocale = (next: Locale) => {
    invoke('example.setLocale', { locale: next }).catch(() => {});
  };

  return {
    locale,
    t: MESSAGES[locale],
    setLocale,
  };
}
