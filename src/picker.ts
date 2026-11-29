import { adopt } from './host.js';
import { targetOf } from './names.js';
import { PICKING_STYLES } from './styles.js';

const SWALLOWED = ['pointerdown', 'mousedown', 'mouseup'] as const;

export interface PickerHandlers {
    isOurs(target: EventTarget | null): boolean;
    hover(element: Element | null): void;
    pick(element: Element, extend: boolean): void;
}

/**
 * Pointing at the page: while it is on, the element under the pointer is followed and a click picks it instead of
 * doing what it would do on the page, where a part of a picture or a button counts as the whole of it. Presses are
 * kept from the page as well, so a menu or a link does not react to being pointed at. Anything that happens in the
 * widget itself is left alone.
 */
export class Picker {
    private on = false;

    private unstyle: (() => void) | null = null;

    private hovered: Element | null = null;

    constructor(private readonly handlers: PickerHandlers) {}

    get active(): boolean {
        return this.on;
    }

    start(): void {
        if (this.on) {
            return;
        }

        this.on = true;
        document.addEventListener('mousemove', this.move, true);
        SWALLOWED.forEach((type) => document.addEventListener(type, this.swallow, true));
        document.addEventListener('click', this.click, true);
        this.unstyle = adopt(document, PICKING_STYLES);
    }

    stop(): void {
        if (!this.on) {
            return;
        }

        this.on = false;
        this.hovered = null;
        document.removeEventListener('mousemove', this.move, true);
        SWALLOWED.forEach((type) => document.removeEventListener(type, this.swallow, true));
        document.removeEventListener('click', this.click, true);
        this.unstyle?.();
        this.unstyle = null;
    }

    private targetAt(x: number, y: number): Element | null {
        const element = document.elementFromPoint(x, y);

        return element && !this.handlers.isOurs(element) ? targetOf(element) : null;
    }

    private readonly move = (event: MouseEvent): void => {
        const element = this.handlers.isOurs(event.target) ? null : this.targetAt(event.clientX, event.clientY);

        if (element === this.hovered) {
            return;
        }

        this.hovered = element;
        this.handlers.hover(element);
    };

    private readonly swallow = (event: Event): void => {
        if (this.handlers.isOurs(event.target)) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
    };

    private readonly click = (event: MouseEvent): void => {
        if (this.handlers.isOurs(event.target)) {
            return;
        }

        this.swallow(event);

        const element = this.targetAt(event.clientX, event.clientY);

        if (element) {
            this.handlers.pick(element, event.shiftKey);
        }
    };
}
