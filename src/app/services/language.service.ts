import { Injectable, signal } from '@angular/core';

type SupportedLocale = 'fr' | 'en';

const STORAGE_KEY = 'app-locale';
const DEFAULT_LOCALE: SupportedLocale = 'fr';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly localeSignal = signal<SupportedLocale>(this.resolveInitialLocale());

  locale(): SupportedLocale {
    return this.localeSignal();
  }

  toggleLocale(): void {
    const nextLocale: SupportedLocale = this.localeSignal() === 'fr' ? 'en' : 'fr';
    this.setLocale(nextLocale);
  }

  setLocale(locale: SupportedLocale): void {
    if (locale === this.localeSignal()) {
      return;
    }

    this.localeSignal.set(locale);

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, locale);
      window.location.reload();
    }
  }

  private resolveInitialLocale(): SupportedLocale {
    if (typeof window === 'undefined') {
      return DEFAULT_LOCALE;
    }

    const storedLocale = window.localStorage.getItem(STORAGE_KEY);
    if (storedLocale === 'en' || storedLocale === 'fr') {
      return storedLocale;
    }

    return DEFAULT_LOCALE;
  }
}
