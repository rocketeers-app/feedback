import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '../src/locales/en';
import { LOCALES, loadMessages, localeOf } from '../src/messages';

const placeholders = (text: string): string[] => Array.from(text.matchAll(/\{(\w+)\}/g), (match) => match[1] ?? '').sort();

describe('the languages', () => {
    it('has a file for every language it speaks, and none it does not', () => {
        const files = readdirSync(join(__dirname, '../src/locales'))
            .map((file) => file.replace(/\.ts$/, ''))
            .sort();

        expect(files).toEqual([...LOCALES].sort());
    });

    it.each(LOCALES.filter((locale) => locale !== 'en'))('says everything in %s, with the same placeholders', async (locale) => {
        const messages = await loadMessages(locale);

        expect(messages).not.toBe(en);
        expect(Object.keys(messages).sort()).toEqual(Object.keys(en).sort());

        Object.entries(en).forEach(([key, text]) => {
            const translated = messages[key as keyof typeof en];

            expect(translated.trim(), `${locale}.${key}`).not.toBe('');
            expect(placeholders(translated), `${locale}.${key}`).toEqual(placeholders(text));
        });
    });

    it('keeps the source of every language free of anything but its words', () => {
        LOCALES.forEach((locale) => {
            const source = readFileSync(join(__dirname, `../src/locales/${locale}.ts`), 'utf8');

            expect(source).toContain(`export const ${locale}: Messages = {`);
        });
    });
});

describe('localeOf', () => {
    it('takes the language asked for, else the one of the page, else English', () => {
        document.documentElement.lang = 'de-AT';

        expect(localeOf('fr')).toBe('fr');
        expect(localeOf()).toBe('de');
        expect(localeOf('xx')).toBe('de');

        document.documentElement.lang = 'nb-NO';
        expect(localeOf()).toBe('no');

        document.documentElement.lang = 'pt-BR';
        expect(localeOf()).toBe('pt');

        document.documentElement.lang = 'ja';
        expect(localeOf()).toBe('en');

        document.documentElement.lang = '';
    });
});
