const MAX_SELECTOR_DEPTH = 6;
const MAX_TEXT = 300;
const CARD_GAP = 16;
const CARD_MARGIN = 12;

const NAMED =
    'a,button,label,summary,input,select,textarea,img,h1,h2,h3,h4,h5,h6,li,td,th,[role],[aria-label],[title]';

export interface PointerRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface Size {
    width: number;
    height: number;
}

export interface PointedElement {
    element: Element;
    selector: string;
    label: string;
    text: string;
    url: string;
    title: string;
    viewport: Size;
}

export type PointedDetails = Pick<PointedElement, 'selector' | 'label' | 'text'>;

const escape = (value: string): string =>
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
        ? CSS.escape(value)
        : value.replace(/[^a-zA-Z0-9_-]/g, '\\$&');

const isUnique = (selector: string): boolean => {
    try {
        return document.querySelectorAll(selector).length === 1;
    } catch {
        return false;
    }
};

/** The shortest unique selector up to a few levels deep; the tag alone for the body and the document element. */
export function selectorOf(element: Element): string {
    if (element.id && isUnique(`#${escape(element.id)}`)) {
        return `#${escape(element.id)}`;
    }

    const parts: string[] = [];
    let current: Element | null = element;

    while (
        current &&
        current !== document.body &&
        current !== document.documentElement &&
        parts.length < MAX_SELECTOR_DEPTH
    ) {
        const node: Element = current;
        const tag = node.tagName.toLowerCase();
        const testId = node.getAttribute('data-testid');

        if (testId) {
            parts.unshift(`${tag}[data-testid="${testId.replace(/"/g, '\\"')}"]`);
        } else if (node.id) {
            parts.unshift(`#${escape(node.id)}`);
        } else {
            const siblings = node.parentElement
                ? Array.from(node.parentElement.children).filter(
                      (child) => child.tagName === node.tagName,
                  )
                : [];

            parts.unshift(
                siblings.length > 1
                    ? `${tag}:nth-of-type(${siblings.indexOf(node) + 1})`
                    : tag,
            );
        }

        const selector = parts.join(' > ');

        if (isUnique(selector)) {
            return selector;
        }

        current = node.parentElement;
    }

    return parts.join(' > ') || element.tagName.toLowerCase();
}

export const textOf = (element: Element): string =>
    (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);

const nameOf = (element: Element): string =>
    element.getAttribute('aria-label') ||
    element.getAttribute('alt') ||
    element.getAttribute('title') ||
    element.getAttribute('placeholder') ||
    textOf(element).slice(0, 40) ||
    element.getAttribute('role') ||
    '';

/** The tag and a readable name, from the element or the nearest named element around it. */
export function labelOf(element: Element): string {
    const named = nameOf(element)
        ? element
        : (element.parentElement?.closest(NAMED) ?? element);
    const name = nameOf(named);
    const tag = named.tagName.toLowerCase();

    return name ? `${tag} · ${name}` : tag;
}

export const rectOf = (element: Element): PointerRect => {
    const rect = element.getBoundingClientRect();

    return {
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
    };
};

export const describe = (element: Element): PointedElement => ({
    element,
    selector: selectorOf(element),
    label: labelOf(element),
    text: textOf(element),
    url: window.location.href,
    title: document.title,
    viewport: { width: window.innerWidth, height: window.innerHeight },
});

const clamp = (value: number, min: number, max: number): number =>
    Math.max(min, Math.min(value, Math.max(min, max)));

/**
 * Where the card about a pointed element goes in the window: to its right, else to its left, else
 * below or above it, aligned with its top and always pushed back inside the window.
 */
export function cardPlacement(
    rect: PointerRect,
    card: Size,
    viewport: Size,
): { left: number; top: number } {
    const fitsRight =
        rect.x + rect.width + CARD_GAP + card.width + CARD_MARGIN <= viewport.width;
    const fitsLeft = rect.x - CARD_GAP - card.width >= CARD_MARGIN;
    const maxLeft = viewport.width - card.width - CARD_MARGIN;
    const maxTop = viewport.height - card.height - CARD_MARGIN;

    if (fitsRight || fitsLeft) {
        return {
            left: fitsRight
                ? rect.x + rect.width + CARD_GAP
                : rect.x - CARD_GAP - card.width,
            top: clamp(rect.y, CARD_MARGIN, maxTop),
        };
    }

    const below = rect.y + rect.height + CARD_GAP;
    const above = rect.y - CARD_GAP - card.height;

    return {
        left: clamp(rect.x, CARD_MARGIN, maxLeft),
        top:
            below + card.height + CARD_MARGIN <= viewport.height
                ? below
                : above >= CARD_MARGIN
                  ? above
                  : clamp(below, CARD_MARGIN, maxTop),
    };
}
