import assert from 'node:assert/strict';
import test from 'node:test';
import { formatCurrencyINR, formatNumber } from '../src/core/i18n/formatters.ts';
import { findSupportedLocale, resolveSupportedLocale } from '../src/core/i18n/locale-registry.ts';
import { resolveLocalePreference } from '../src/core/i18n/locale-preference.ts';
import { haveSameTranslationKeys } from '../src/core/i18n/resource-validation.ts';
import { TRANSLATIONS } from '../src/core/i18n/resources.ts';

test('device locale resolution preserves Hinglish script and falls back safely', () => {
  assert.equal(findSupportedLocale(['hi-Latn-US']), 'hi-Latn-IN');
  assert.equal(findSupportedLocale(['mr']), 'mr-IN');
  assert.equal(findSupportedLocale(['fr-FR']), null);
  assert.equal(resolveSupportedLocale(['fr-FR']), 'en-IN');
});

test('explicit BrickOps locale survives normal restart but a later supported system locale change is detected', () => {
  const stored = { locale: 'hi-IN' as const, systemLanguageTagAtSelection: 'en-IN' };
  assert.deepEqual(resolveLocalePreference(stored, 'en-IN'), {
    locale: 'hi-IN',
    requiresFirstLaunchConfirmation: false,
    systemPreferenceChanged: false
  });
  assert.deepEqual(resolveLocalePreference(stored, 'mr-IN'), {
    locale: 'mr-IN',
    requiresFirstLaunchConfirmation: false,
    systemPreferenceChanged: true
  });
});

test('first launch suggests a supported device locale but still requires confirmation', () => {
  assert.deepEqual(resolveLocalePreference(null, 'hi-Latn-IN'), {
    locale: 'hi-Latn-IN',
    requiresFirstLaunchConfirmation: true,
    systemPreferenceChanged: false
  });
});

test('all launch translation packs contain the same keys', () => {
  assert.equal(haveSameTranslationKeys(TRANSLATIONS, 'en-IN'), true);
});

test('currency and numbers keep Latin digits and Indian grouping across launch locales', () => {
  for (const locale of ['en-IN', 'hi-IN', 'hi-Latn-IN', 'mr-IN'] as const) {
    const currency = formatCurrencyINR(1234567.5, locale);
    const number = formatNumber(1234567.5, locale);
    assert.match(currency, /₹/);
    assert.match(currency, /12,34,567/);
    assert.match(number, /12,34,567/);
    assert.doesNotMatch(currency, /[०-९]/);
  }
});
