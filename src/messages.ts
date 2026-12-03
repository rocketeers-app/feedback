import type { NameKind, NameWords } from './names.js';

export type Locale = 'en' | 'nl';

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
}

const MESSAGES: Record<Locale, Messages> = {
    en: {
        launcher: 'Feedback',
        launcherCount: '{count} in your feedback',
        drag: 'Drag to move',
        bar: 'Feedback',
        point: 'Point',
        pointHint: 'Click the part of the page you want to say something about.',
        pointStop: 'Press Esc to stop pointing.',
        record: 'Record',
        recordTitle: 'Record your screen, up to {minutes} minutes',
        recording: 'Recording',
        stop: 'Stop',
        draw: 'Draw',
        drawHint: 'Draw on the page to point something out.',
        drawStop: 'Press Esc to stop drawing.',
        pen: 'Pen',
        arrow: 'Arrow',
        box: 'Rectangle',
        review: 'Review and send',
        hide: 'Hide',
        hideTitle: 'Hide for now, your feedback is kept',
        spot: 'Spot {number}',
        openSpot: 'Review spot {number}',
        video: 'Screen recording',
        openVideo: 'Review the screen recording',
        note: 'What do you want to say about this?',
        noteLabel: 'What you say about spot {number}',
        done: 'Done',
        doneTitle: 'Done (Enter)',
        remove: 'Remove',
        removeSpot: 'Remove spot {number}',
        removeVideo: 'Remove the screen recording',
        more: '{name} and {count} more',
        title: 'Your feedback',
        from: 'As {name}',
        closePanel: 'Close',
        empty: 'Nothing collected yet.',
        emptyHint: 'Point at something on the page and say what you notice.',
        pointMore: 'Point at something',
        wholePage: 'Say something about this whole page',
        wholePageName: 'This page',
        recordLong: 'Record a video, up to {minutes} minutes',
        stepOf: 'Step {number} of {total}',
        next: 'Next',
        back: 'Back',
        videoNote: 'What should we look out for in this recording?',
        videoNoteLabel: 'What you say about the screen recording',
        overview: 'Overview',
        noNote: 'No note',
        goToStep: 'Go to {name}',
        remark: 'Overall remark',
        optional: 'optional',
        remarkPlaceholder: 'Anything to add about all of it?',
        needsText: 'Write what you mean at a spot, with the recording or in the overall remark.',
        send: 'Send',
        sending: 'Sending… {percent}%',
        retry: 'Try again',
        discardAll: 'Discard all',
        discardConfirm: 'Discard all of this feedback? This cannot be undone.',
        keep: 'Keep',
        discard: 'Discard',
        sent: 'Thanks, your feedback was sent.',
        sentBody: 'The people behind this app can see it now.',
        close: 'Close',
        capturing: 'Taking a screenshot…',
        noScreenshot: 'No screenshot',
        tooManySpots: 'You can point at up to {max} spots. Remove one to point at another.',
        tooManyElements: 'A spot can cover up to {max} parts of the page.',
        recordDenied: 'The recording did not start because sharing the screen was not allowed.',
        recordFailed: 'The recording failed. Try again.',
        recordCut: 'The recording stopped when the page changed. What was recorded is kept.',
        added: 'Spot {number} added',
        failed: 'Your feedback could not be sent. Check your connection and try again.',
        forbidden: 'Feedback is not turned on for this site. Contact the people who run this app.',
        unknown: 'Feedback is not set up correctly on this site. Contact the people who run this app.',
        throttled: 'That is a lot of feedback in a short time. Wait a moment, then try again.',
        kindButton: 'Button',
        kindLink: 'Link',
        kindField: 'Field',
        kindSelect: 'Dropdown',
        kindCheckbox: 'Checkbox',
        kindRadio: 'Option',
        kindImage: 'Image',
        kindHeading: 'Heading',
        kindCell: 'Table cell',
        kindRow: 'Table row',
        kindTable: 'Table',
        kindItem: 'List item',
        kindSection: 'Section',
        kindDialog: 'Window',
        kindNavigation: 'Navigation',
        kindForm: 'Form',
        kindMenu: 'Menu',
        area: 'This part of the page',
    },
    nl: {
        launcher: 'Feedback',
        launcherCount: '{count} in je feedback',
        drag: 'Sleep om te verplaatsen',
        bar: 'Feedback',
        point: 'Aanwijzen',
        pointHint: 'Klik op het deel van de pagina waar je iets over wilt zeggen.',
        pointStop: 'Esc stopt het aanwijzen.',
        record: 'Opnemen',
        recordTitle: 'Neem je scherm op, maximaal {minutes} minuten',
        recording: 'Opname loopt',
        stop: 'Stop',
        draw: 'Tekenen',
        drawHint: 'Teken op de pagina om iets aan te wijzen.',
        drawStop: 'Esc stopt het tekenen.',
        pen: 'Pen',
        arrow: 'Pijl',
        box: 'Rechthoek',
        review: 'Nakijken en versturen',
        hide: 'Verbergen',
        hideTitle: 'Even verbergen, je feedback blijft bewaard',
        spot: 'Plek {number}',
        openSpot: 'Plek {number} nakijken',
        video: 'Schermopname',
        openVideo: 'De schermopname nakijken',
        note: 'Wat wil je hierover zeggen?',
        noteLabel: 'Wat je over plek {number} zegt',
        done: 'Klaar',
        doneTitle: 'Klaar (Enter)',
        remove: 'Verwijderen',
        removeSpot: 'Plek {number} verwijderen',
        removeVideo: 'De schermopname verwijderen',
        more: '{name} en nog {count}',
        title: 'Je feedback',
        from: 'Als {name}',
        closePanel: 'Sluiten',
        empty: 'Nog niets verzameld.',
        emptyHint: 'Wijs iets aan op de pagina en zeg erbij wat je opvalt.',
        pointMore: 'Iets aanwijzen',
        wholePage: 'Iets over deze hele pagina zeggen',
        wholePageName: 'Deze pagina',
        recordLong: 'Video opnemen, maximaal {minutes} minuten',
        stepOf: 'Stap {number} van {total}',
        next: 'Volgende',
        back: 'Vorige',
        videoNote: 'Waar moeten we op letten in deze opname?',
        videoNoteLabel: 'Wat je zegt over de schermopname',
        overview: 'Overzicht',
        noNote: 'Geen opmerking',
        goToStep: 'Naar {name}',
        remark: 'Algemene toelichting',
        optional: 'optioneel',
        remarkPlaceholder: 'Wil je nog iets kwijt over het geheel?',
        needsText: 'Schrijf bij een plek, bij de opname of in de toelichting wat je bedoelt.',
        send: 'Versturen',
        sending: 'Versturen… {percent}%',
        retry: 'Opnieuw proberen',
        discardAll: 'Alles weggooien',
        discardConfirm: 'Alle feedback weggooien? Dat kan niet ongedaan worden.',
        keep: 'Behouden',
        discard: 'Weggooien',
        sent: 'Bedankt, je feedback is verstuurd.',
        sentBody: 'De makers van deze app kunnen het nu zien.',
        close: 'Sluiten',
        capturing: 'Schermafbeelding maken…',
        noScreenshot: 'Geen schermafbeelding',
        tooManySpots: 'Je kunt tot {max} plekken aanwijzen. Verwijder er een om iets anders aan te wijzen.',
        tooManyElements: 'Een plek kan uit hoogstens {max} delen van de pagina bestaan.',
        recordDenied: 'De opname is niet gestart, omdat het delen van het scherm niet is toegestaan.',
        recordFailed: 'De opname is mislukt. Probeer het opnieuw.',
        recordCut: 'De opname stopte toen de pagina wisselde. Wat er is opgenomen, is bewaard.',
        added: 'Plek {number} toegevoegd',
        failed: 'Je feedback kon niet worden verstuurd. Controleer je verbinding en probeer het opnieuw.',
        forbidden: 'Feedback staat niet aan voor deze site. Neem contact op met de makers van de app.',
        unknown: 'Feedback is op deze site niet goed ingesteld. Neem contact op met de makers van de app.',
        throttled: 'Dat is veel feedback in korte tijd. Wacht even en probeer het dan opnieuw.',
        kindButton: 'Knop',
        kindLink: 'Link',
        kindField: 'Invoerveld',
        kindSelect: 'Keuzelijst',
        kindCheckbox: 'Vinkje',
        kindRadio: 'Keuze',
        kindImage: 'Afbeelding',
        kindHeading: 'Kop',
        kindCell: 'Tabelcel',
        kindRow: 'Tabelrij',
        kindTable: 'Tabel',
        kindItem: 'Lijstitem',
        kindSection: 'Onderdeel',
        kindDialog: 'Venster',
        kindNavigation: 'Navigatie',
        kindForm: 'Formulier',
        kindMenu: 'Menu',
        area: 'Dit deel van de pagina',
    },
};

export const localeOf = (requested?: string): Locale => {
    if (requested === 'en' || requested === 'nl') {
        return requested;
    }

    const lang = typeof document !== 'undefined' ? document.documentElement.lang.toLowerCase() : '';

    return lang.startsWith('nl') ? 'nl' : 'en';
};

export function messagesFor(locale?: Locale, overrides: Partial<Messages> = {}): Messages {
    const base = MESSAGES[localeOf(locale)];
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
    };
}
