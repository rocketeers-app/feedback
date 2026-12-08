export type NameKind =
    | 'button'
    | 'link'
    | 'field'
    | 'select'
    | 'checkbox'
    | 'radio'
    | 'image'
    | 'heading'
    | 'cell'
    | 'row'
    | 'table'
    | 'item'
    | 'section'
    | 'dialog'
    | 'navigation'
    | 'form'
    | 'menu';

export type SpotKind = NameKind | 'page';

export const SPOT_KINDS: readonly SpotKind[] = [
    'button',
    'link',
    'field',
    'select',
    'checkbox',
    'radio',
    'image',
    'heading',
    'cell',
    'row',
    'table',
    'item',
    'section',
    'dialog',
    'navigation',
    'form',
    'menu',
    'page',
];

export interface Named {
    kind: NameKind | null;
    text: string;
}

export interface NameWords {
    kinds: Record<NameKind, string>;
    area: string;
    page: string;
    more: (name: string, count: number) => string;
    quote: readonly [string, string];
}

const MAX_NAME = 40;
const CONTAINER_SIZE = 12;

const INTERACTIVE = [
    'button',
    'a[href]',
    'summary',
    'label',
    'select',
    'textarea',
    'input',
    '[role="button"]',
    '[role="link"]',
    '[role="menuitem"]',
    '[role="tab"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="switch"]',
    '[role="option"]',
].join(',');

const HEADINGS = 'h1,h2,h3,h4,h5,h6,[role="heading"],legend,caption';

const FIELDS = 'input,select,textarea';

const TARGETS = [
    'button',
    'a[href]',
    'summary',
    'label',
    '[role="button"]',
    '[role="link"]',
    '[role="tab"]',
    '[role="menuitem"]',
    '[role="option"]',
].join(',');

/**
 * What pointing at an element is about: the whole picture when a part of an SVG is under the pointer, and the button,
 * link, tab, menu item or label it sits in, since nobody means the icon or the text inside a button on its own.
 */
export function targetOf(element: Element): Element {
    let svg: Element | null = element.closest('svg');

    while (svg?.parentElement?.closest('svg')) {
        svg = svg.parentElement.closest('svg');
    }

    const base = svg ?? element;

    return base.matches(FIELDS) ? base : (base.closest(TARGETS) ?? base);
}

const BY_ROLE: Record<string, NameKind> = {
    button: 'button',
    menuitem: 'button',
    tab: 'button',
    link: 'link',
    textbox: 'field',
    searchbox: 'field',
    combobox: 'select',
    listbox: 'select',
    option: 'item',
    checkbox: 'checkbox',
    switch: 'checkbox',
    radio: 'radio',
    img: 'image',
    heading: 'heading',
    cell: 'cell',
    gridcell: 'cell',
    columnheader: 'cell',
    rowheader: 'cell',
    row: 'row',
    table: 'table',
    grid: 'table',
    listitem: 'item',
    dialog: 'dialog',
    alertdialog: 'dialog',
    navigation: 'navigation',
    form: 'form',
    menu: 'menu',
    menubar: 'menu',
    region: 'section',
};

const BY_TAG: Record<string, NameKind> = {
    button: 'button',
    summary: 'button',
    a: 'link',
    textarea: 'field',
    select: 'select',
    img: 'image',
    picture: 'image',
    h1: 'heading',
    h2: 'heading',
    h3: 'heading',
    h4: 'heading',
    h5: 'heading',
    h6: 'heading',
    td: 'cell',
    th: 'cell',
    tr: 'row',
    table: 'table',
    li: 'item',
    dialog: 'dialog',
    nav: 'navigation',
    form: 'form',
    menu: 'menu',
    section: 'section',
    article: 'section',
    aside: 'section',
};

const INPUT_KINDS: Record<string, NameKind> = {
    button: 'button',
    submit: 'button',
    reset: 'button',
    image: 'button',
    checkbox: 'checkbox',
    radio: 'radio',
};

const squish = (value: string | null | undefined): string => (value ?? '').replace(/\s+/g, ' ').trim();

const shorten = (value: string): string =>
    value.length > MAX_NAME ? `${value.slice(0, MAX_NAME - 1).trimEnd()}…` : value;

const kindOf = (element: Element): NameKind | null => {
    const role = element.getAttribute('role')?.split(/\s+/)[0] ?? '';
    const tag = element.tagName.toLowerCase();

    if (BY_ROLE[role]) {
        return BY_ROLE[role];
    }

    if (tag === 'input') {
        return INPUT_KINDS[(element.getAttribute('type') ?? 'text').toLowerCase()] ?? 'field';
    }

    if (tag === 'a') {
        return element.hasAttribute('href') ? 'link' : null;
    }

    if (tag === 'svg') {
        return element.hasAttribute('aria-label') ? 'image' : null;
    }

    if (element.getAttribute('contenteditable') === 'true') {
        return 'field';
    }

    return BY_TAG[tag] ?? null;
};

const labelledBy = (element: Element): string =>
    squish(
        (element.getAttribute('aria-labelledby') ?? '')
            .split(/\s+/)
            .filter(Boolean)
            .map((id) => element.ownerDocument.getElementById(id)?.textContent ?? '')
            .join(' '),
    );

const fieldLabel = (element: Element): string => {
    const id = element.getAttribute('id');
    const explicit = id
        ? Array.from(element.ownerDocument.querySelectorAll('label')).find(
              (label) => label.getAttribute('for') === id,
          )
        : null;
    const wrapping = element.closest('label');
    const label = explicit ?? wrapping;

    if (!label) {
        return '';
    }

    const clone = label.cloneNode(true) as Element;

    clone.querySelectorAll('input,select,textarea').forEach((field) => field.remove());

    return squish(clone.textContent);
};

const headingIn = (element: Element): string => squish(element.querySelector(HEADINGS)?.textContent);

const controlOf = (label: Element): Element | null => {
    const id = label.getAttribute('for');

    return (id ? label.ownerDocument.getElementById(id) : null) ?? label.querySelector(FIELDS);
};

const textOf = (element: Element, kind: NameKind | null): string => {
    const own =
        squish(element.getAttribute('aria-label')) ||
        labelledBy(element) ||
        (kind === 'field' || kind === 'select' || kind === 'checkbox' || kind === 'radio'
            ? fieldLabel(element)
            : '') ||
        squish(element.getAttribute('alt')) ||
        squish(element.getAttribute('title'));

    if (own) {
        return own;
    }

    if (kind === 'field') {
        return squish(element.getAttribute('placeholder'));
    }

    if (kind === 'button' && element.tagName.toLowerCase() === 'input') {
        return squish(element.getAttribute('value'));
    }

    if (kind === 'section' || kind === 'dialog' || kind === 'table' || kind === 'form' || kind === 'navigation' || kind === 'menu') {
        return headingIn(element);
    }

    if (kind === 'select') {
        const select = element as HTMLSelectElement;

        return squish(select.selectedOptions?.[0]?.textContent);
    }

    return squish(element.textContent);
};

const isContainer = (element: Element): boolean =>
    element.querySelectorAll('*').length > CONTAINER_SIZE;

/**
 * What a person would call the element they pointed at: the kind of thing it is and what it says, kept apart so it
 * can be put in words in any language later. A field is named after its label, and a large block of the page after
 * its heading. The technical label from `labelOf` still goes to the server.
 */
export function nameOf(element: Element): Named {
    const found = element.closest(INTERACTIVE) ?? element;
    const target = found.tagName.toLowerCase() === 'label' ? (controlOf(found) ?? found) : found;
    const kind = kindOf(target);

    if (kind === null && isContainer(target)) {
        const heading = shorten(headingIn(target));

        return heading ? { kind: 'section', text: heading } : { kind: null, text: '' };
    }

    return { kind, text: shorten(textOf(target, kind)) };
}

/** A spot in words: `Button “Save”`, the kind alone, the quoted text alone, or the part of the page as a last resort. */
export function nameFor(kind: SpotKind | null, text: string, words: NameWords): string {
    if (kind === 'page') {
        return words.page;
    }

    if (kind && text) {
        return `${words.kinds[kind]} ${words.quote[0]}${text}${words.quote[1]}`;
    }

    if (kind) {
        return words.kinds[kind];
    }

    return text ? `${words.quote[0]}${text}${words.quote[1]}` : words.area;
}

/** The name of a spot, with how many more elements it covers when it covers several. */
export function spotName(
    spot: { kind: SpotKind | null; name: string; elements: readonly unknown[] },
    words: NameWords,
): string {
    const name = nameFor(spot.kind, spot.name, words);

    return spot.elements.length > 1 ? words.more(name, spot.elements.length - 1) : name;
}
