'use client';

import { LOCALES, LOCALE_LABELS, type Locale } from '@/i18n/dictionaries';
import { useI18n } from '@/i18n/I18nProvider';
import { cn } from '@/lib/cn';

/**
 * A two-option segmented control rather than a dropdown: with exactly two
 * languages a select costs an extra click and hides the alternative.
 */
export function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();

  return (
    <div
      role="group"
      aria-label="Language"
      className="flex items-center rounded-[var(--radius-control)] border border-border bg-surface p-0.5"
    >
      {LOCALES.map((option: Locale) => (
        <button
          key={option}
          type="button"
          onClick={() => setLocale(option)}
          aria-pressed={locale === option}
          title={LOCALE_LABELS[option]}
          className={cn(
            'rounded-[6px] px-2 py-1 text-xs font-medium transition-colors',
            locale === option
              ? 'bg-surface text-text shadow-[var(--shadow-xs)] ring-1 ring-border'
              : 'text-text-muted hover:text-text',
          )}
        >
          {option === 'hy' ? 'ՀԱՅ' : 'ENG'}
        </button>
      ))}
    </div>
  );
}
