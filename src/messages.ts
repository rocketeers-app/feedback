import { en } from './locales/en.js';
import type { NameKind, NameWords } from './names.js';

/** The languages the widget speaks: the official languages of the EU, with Norwegian, Icelandic, Ukrainian, Turkish and Catalan. */
export const LOCALES = [
    'bg', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'fi', 'fr', 'ga', 'hr', 'hu', 'is',
    'it', 'lt', 'lv', 'mt', 'nl', 'no', 'pl', 'pt', 'ro', 'sk', 'sl', 'sv', 'tr', 'uk',
] as const;

export type Locale = (typeof LOCALES)[number];

export interface Messages {
    launcher: string;
    launcherCount: string;
    drag: string;
    bar: string;
    point: string;
    pointHint: string;
    pointStop: string;
    record: string;
    recordTitle: string;
    recording: string;
    stop: string;
    draw: string;
    drawHint: string;
    drawStop: string;
    pen: string;
    arrow: string;
    box: string;
    review: string;
    hide: string;
    hideTitle: string;
    spot: string;
    openSpot: string;
    video: string;
    openVideo: string;
    note: string;
    noteLabel: string;
    done: string;
    doneTitle: string;
    remove: string;
    removeSpot: string;
    removeVideo: string;
    more: string;
    title: string;
    from: string;
    closePanel: string;
    empty: string;
    emptyHint: string;
    pointMore: string;
    wholePage: string;
    wholePageName: string;
    recordLong: string;
    stepOf: string;
    next: string;
    back: string;
    videoNote: string;
    videoNoteLabel: string;
    overview: string;
    noNote: string;
    goToStep: string;
    remark: string;
    optional: string;
    remarkPlaceholder: string;
    needsText: string;
    send: string;
    sending: string;
    retry: string;
    discardAll: string;
    discardConfirm: string;
    keep: string;
    discard: string;
    sent: string;
    sentBody: string;
    close: string;
    capturing: string;
    noScreenshot: string;
    tooManySpots: string;
    tooManyElements: string;
    recordDenied: string;
    recordFailed: string;
    recordCut: string;
    added: string;
    failed: string;
    forbidden: string;
    unknown: string;
    throttled: string;
    kindButton: string;
    kindLink: string;
    kindField: string;
    kindSelect: string;
    kindCheckbox: string;
    kindRadio: string;
    kindImage: string;
    kindHeading: string;
    kindCell: string;
    kindRow: string;
    kindTable: string;
    kindItem: string;
    kindSection: string;
    kindDialog: string;
    kindNavigation: string;
    kindForm: string;
    kindMenu: string;
    area: string;
    annotate: string;
    undo: string;
    clearDrawing: string;
    quoteOpen: string;
    quoteClose: string;
}

const LOADERS: Record<Exclude<Locale, 'en'>, () => Promise<Messages>> = {
    bg: () => import('./locales/bg.js').then((module) => module.bg),
    ca: () => import('./locales/ca.js').then((module) => module.ca),
    cs: () => import('./locales/cs.js').then((module) => module.cs),
    da: () => import('./locales/da.js').then((module) => module.da),
    de: () => import('./locales/de.js').then((module) => module.de),
    el: () => import('./locales/el.js').then((module) => module.el),
    es: () => import('./locales/es.js').then((module) => module.es),
    et: () => import('./locales/et.js').then((module) => module.et),
    fi: () => import('./locales/fi.js').then((module) => module.fi),
    fr: () => import('./locales/fr.js').then((module) => module.fr),
    ga: () => import('./locales/ga.js').then((module) => module.ga),
    hr: () => import('./locales/hr.js').then((module) => module.hr),
    hu: () => import('./locales/hu.js').then((module) => module.hu),
    is: () => import('./locales/is.js').then((module) => module.is),
    it: () => import('./locales/it.js').then((module) => module.it),
    lt: () => import('./locales/lt.js').then((module) => module.lt),
    lv: () => import('./locales/lv.js').then((module) => module.lv),
    mt: () => import('./locales/mt.js').then((module) => module.mt),
    nl: () => import('./locales/nl.js').then((module) => module.nl),
    no: () => import('./locales/no.js').then((module) => module.no),
    pl: () => import('./locales/pl.js').then((module) => module.pl),
    pt: () => import('./locales/pt.js').then((module) => module.pt),
    ro: () => import('./locales/ro.js').then((module) => module.ro),
    sk: () => import('./locales/sk.js').then((module) => module.sk),
    sl: () => import('./locales/sl.js').then((module) => module.sl),
    sv: () => import('./locales/sv.js').then((module) => module.sv),
    tr: () => import('./locales/tr.js').then((module) => module.tr),
    uk: () => import('./locales/uk.js').then((module) => module.uk),
};

const loaded = new Map<Locale, Messages>([['en', en]]);

const ALIASES: Record<string, Locale> = { nb: 'no', nn: 'no' };

const isLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);

/**
 * The language to speak: the one asked for when the widget knows it, else the language of the page by its
 * `<html lang>`, with Norwegian Bokmål and Nynorsk as Norwegian and any region dropped, else English.
 */
export const localeOf = (requested?: string): Locale => {
    const wanted = [requested, typeof document !== 'undefined' ? document.documentElement.lang : '']
        .map((value) => (typeof value === 'string' ? value.trim().toLowerCase() : ''))
        .filter((value) => value !== '');

    for (const value of wanted) {
        const base = value.split(/[-_]/)[0] ?? '';
        const locale = ALIASES[base] ?? base;

        if (isLocale(locale)) {
            return locale;
        }
    }

    return 'en';
};

/** The words of a language, loaded once. A language that cannot be loaded falls back to English. */
export async function loadMessages(locale: Locale): Promise<Messages> {
    const known = loaded.get(locale);

    if (known) {
        return known;
    }

    try {
        const messages = await LOADERS[locale as Exclude<Locale, 'en'>]();

        loaded.set(locale, messages);

        return messages;
    } catch {
        return en;
    }
}

/** The words of a language with the app's own wording on top, or null while the language is not loaded yet. */
export function messagesFor(locale: Locale, overrides: Partial<Messages> = {}): Messages | null {
    const base = loaded.get(locale);

    if (!base) {
        return null;
    }

    const valid = Object.fromEntries(
        Object.entries(overrides).filter(([key, value]) => key in base && typeof value === 'string'),
    );

    return { ...base, ...valid };
}

export const format = (template: string, values: Record<string, string | number>): string =>
    template.replace(/\{(\w+)\}/g, (match, key: string) =>
        key in values ? String(values[key]) : match,
    );

const KIND_KEYS: Record<NameKind, keyof Messages> = {
    button: 'kindButton',
    link: 'kindLink',
    field: 'kindField',
    select: 'kindSelect',
    checkbox: 'kindCheckbox',
    radio: 'kindRadio',
    image: 'kindImage',
    heading: 'kindHeading',
    cell: 'kindCell',
    row: 'kindRow',
    table: 'kindTable',
    item: 'kindItem',
    section: 'kindSection',
    dialog: 'kindDialog',
    navigation: 'kindNavigation',
    form: 'kindForm',
    menu: 'kindMenu',
};

export function wordsOf(messages: Messages): NameWords {
    return {
        kinds: Object.fromEntries(
            Object.entries(KIND_KEYS).map(([kind, key]) => [kind, messages[key]]),
        ) as Record<NameKind, string>,
        area: messages.area,
        page: messages.wholePageName,
        more: (name, count) => format(messages.more, { name, count }),
        quote: [messages.quoteOpen, messages.quoteClose],
    };
}
