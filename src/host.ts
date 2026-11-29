import { HOST_TAG } from './brand.js';

/**
 * Popups such as dropdowns, selects and dialogs close on a pointer press or focus outside of them, and modal ones turn
 * off pointer events on the body. The widget is outside of every popup, so those events are kept from reaching the
 * page's listeners when they start or end in the widget, which leaves an open popup open to point at.
 */
const SHIELDED = ['pointerdown', 'mousedown', 'touchstart', 'focusin', 'focusout'] as const;

/**
 * A key pressed in the shadow tree reaches the page with the host as its target, so a page shortcut cannot tell it
 * came from a text field. Every key event of the widget is therefore stopped on the window and handled there.
 */
const KEYS = ['keydown', 'keyup', 'keypress'] as const;

const isModal = (dialog: HTMLDialogElement): boolean => {
    try {
        return dialog.matches(':modal');
    } catch {
        return dialog.open;
    }
};

const topModal = (): HTMLDialogElement | null => {
    const modals = Array.from(document.querySelectorAll('dialog')).filter(isModal);

    return modals[modals.length - 1] ?? null;
};

/**
 * Adds a stylesheet to a document or a shadow root, as a constructed sheet where the browser has them because a
 * strict style-src policy refuses a style element, and gives back how to take it away again.
 */
export function adopt(target: Document | ShadowRoot, css: string): () => void {
    try {
        const sheet = new CSSStyleSheet();

        sheet.replaceSync(css);
        target.adoptedStyleSheets = [...target.adoptedStyleSheets, sheet];

        return () => {
            target.adoptedStyleSheets = target.adoptedStyleSheets.filter((other) => other !== sheet);
        };
    } catch {
        const style = document.createElement('style');

        style.textContent = css;
        ('head' in target ? (target.head ?? target.documentElement) : target).appendChild(style);

        return () => style.remove();
    }
}

/**
 * The one element the widget puts in the page: a shadow host, so the page's styles and the widget's never meet. A
 * modal opened with showModal() sits in the browser's top layer and makes everything outside of it inert, so while
 * one is open the host moves into the topmost and keeps the focus it had.
 */
export class Host {
    readonly element: HTMLElement;

    readonly shadow: ShadowRoot;

    readonly root: HTMLDivElement;

    private observer: MutationObserver | null = null;

    private mounted = false;

    constructor(
        css: string,
        private readonly onKey: (event: KeyboardEvent, ours: boolean) => void,
    ) {
        this.element = document.createElement(HOST_TAG);
        this.shadow = this.element.attachShadow({ mode: 'open' });
        this.root = document.createElement('div');
        adopt(this.shadow, css);
        this.shadow.appendChild(this.root);
    }

    isOurs(target: EventTarget | null): boolean {
        return (
            target instanceof Node &&
            (target === this.element ||
                this.element.contains(target) ||
                target.getRootNode() === this.shadow)
        );
    }

    focused(): Element | null {
        return this.shadow.activeElement;
    }

    mount(): void {
        if (this.mounted) {
            return;
        }

        this.mounted = true;
        (topModal() ?? document.body).appendChild(this.element);
        SHIELDED.forEach((type) => window.addEventListener(type, this.shield, true));
        KEYS.forEach((type) => window.addEventListener(type, this.key, true));
        this.observer = new MutationObserver(this.follow);
        this.observer.observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['open'],
        });
    }

    unmount(): void {
        if (!this.mounted) {
            return;
        }

        this.mounted = false;
        SHIELDED.forEach((type) => window.removeEventListener(type, this.shield, true));
        KEYS.forEach((type) => window.removeEventListener(type, this.key, true));
        this.observer?.disconnect();
        this.observer = null;
        this.element.remove();
    }

    private readonly shield = (event: Event): void => {
        const target =
            event instanceof FocusEvent && event.type === 'focusout' ? event.relatedTarget : event.target;

        if (this.isOurs(target)) {
            event.stopPropagation();
        }
    };

    private readonly key = (event: KeyboardEvent): void => {
        const ours = this.isOurs(event.target);

        if (ours) {
            event.stopPropagation();
        }

        if (event.type === 'keydown') {
            this.onKey(event, ours);
        }
    };

    private readonly follow = (): void => {
        const target = topModal() ?? document.body;

        if (!this.mounted || !target || this.element.parentNode === target) {
            return;
        }

        const focused = this.shadow.activeElement;

        target.appendChild(this.element);

        if (focused instanceof HTMLElement) {
            focused.focus({ preventScroll: true });
        }
    };
}
