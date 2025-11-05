import { registerLocaleData } from '@angular/common';
import localeEn from '@angular/common/locales/en';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID, ɵsetLocaleId as setLocaleId } from '@angular/core';
import { loadTranslations } from '@angular/localize';
import '@angular/localize/init';
import { bootstrapApplication } from '@angular/platform-browser';
import { getApp, getApps } from '@angular/fire/app';
import { appConfig } from './app/app.config';
import { App } from './app/app';

type SupportedLocale = 'fr' | 'en';

const DEFAULT_LOCALE: SupportedLocale = 'fr';
const LOCALE_STORAGE_KEY = 'app-locale';

registerLocaleData(localeFr);
registerLocaleData(localeEn);

function resolveDesiredLocale(): SupportedLocale {
    if (typeof window === 'undefined') {
        return DEFAULT_LOCALE;
    }

    const storedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (storedLocale === 'en' || storedLocale === 'fr') {
        return storedLocale;
    }

    return DEFAULT_LOCALE;
}

async function applyLocale(locale: SupportedLocale): Promise<void> {
    if (locale !== DEFAULT_LOCALE) {
        try {
            const response = await fetch(`i18n/messages.${locale}.json`);
            if (response.ok) {
                const translations = await response.json();
                loadTranslations(translations);
            } else {
                console.warn(`Translations not found for locale ${locale}, fallback to default.`);
            }
        } catch (error) {
            console.warn(`Failed to load translations for locale ${locale}.`, error);
        }
    }

    setLocaleId(locale);

    if (typeof document !== 'undefined') {
        document.documentElement.lang = locale;
    }
}

async function bootstrap(): Promise<void> {
    const locale = resolveDesiredLocale();
    await applyLocale(locale);

    await bootstrapApplication(App, {
        ...appConfig,
        providers: [
            ...(appConfig.providers ?? []),
            { provide: LOCALE_ID, useValue: locale }
        ]
    });

    console.log('Firebase apps initialisées :', getApps());
    console.log('App courante :', getApp());
}

bootstrap().catch((err) => console.error(err));
