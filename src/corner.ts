import type { Size } from './element.js';

export interface CornerOffset {
    right: number;
    bottom: number;
}

export interface DraggableCorner {
    offset(): CornerOffset;
    wasDragged(): boolean;
    fit(): void;
    destroy(): void;
}

const DRAG_THRESHOLD = 4;

export const parseCornerOffset = (raw: string | null): CornerOffset | null => {
    try {
        const value = JSON.parse(raw ?? 'null');

        return Number.isFinite(value?.right) && Number.isFinite(value?.bottom)
            ? { right: value.right, bottom: value.bottom }
            : null;
    } catch {
        return null;
    }
};

export const clampCornerOffset = (
    offset: CornerOffset,
    size: Size,
    viewport: Size,
    margin: number,
): CornerOffset => {
    const clamp = (value: number, room: number) =>
        Math.round(Math.min(Math.max(value, margin), Math.max(margin, room)));

    return {
        right: clamp(offset.right, viewport.width - size.width - margin),
        bottom: clamp(offset.bottom, viewport.height - size.height - margin),
    };
};

const stored = (storageKey: string): CornerOffset | null => {
    try {
        return parseCornerOffset(localStorage.getItem(storageKey));
    } catch {
        return null;
    }
};

const store = (storageKey: string, offset: CornerOffset): void => {
    try {
        localStorage.setItem(storageKey, JSON.stringify(offset));
    } catch {
        return;
    }
};

/**
 * Makes a fixed element draggable anywhere on the screen, remembered per device as its distance from the bottom right
 * corner so it keeps its place when the window resizes. The press is listened for on the window in the capture phase
 * and matched on the composed path, because the element sits in a shadow tree and the page may stop pointer presses
 * from propagating. A press that moves less than a few pixels stays a click; `wasDragged` tells the click handler to
 * ignore the click that ends a drag.
 */
export function draggableCorner(
    node: HTMLElement,
    {
        storageKey,
        initial,
        margin = 8,
        onChange,
    }: {
        storageKey: string;
        initial: CornerOffset;
        margin?: number;
        onChange: (offset: CornerOffset, dragging: boolean) => void;
    },
): DraggableCorner {
    let offset = stored(storageKey) ?? initial;
    let dragged = false;
    let release: (() => void) | null = null;

    const within = (next: CornerOffset): CornerOffset =>
        clampCornerOffset(
            next,
            { width: node.offsetWidth, height: node.offsetHeight },
            { width: window.innerWidth, height: window.innerHeight },
            margin,
        );

    const apply = (next: CornerOffset, dragging: boolean): void => {
        offset = next;
        onChange(offset, dragging);
    };

    const fit = (): void => apply(within(offset), false);

    const press = (event: PointerEvent): void => {
        if (event.button !== 0 || !event.composedPath().includes(node)) {
            return;
        }

        const rect = node.getBoundingClientRect();
        const start = {
            x: event.clientX,
            y: event.clientY,
            right: window.innerWidth - rect.right,
            bottom: window.innerHeight - rect.bottom,
        };
        const { cursor, userSelect } = document.body.style;
        let last: CornerOffset | null = null;

        release?.();
        dragged = false;

        const move = (moveEvent: PointerEvent): void => {
            const dx = moveEvent.clientX - start.x;
            const dy = moveEvent.clientY - start.y;

            if (!dragged && Math.hypot(dx, dy) < DRAG_THRESHOLD) {
                return;
            }

            if (!dragged) {
                dragged = true;
                document.body.style.cursor = 'grabbing';
                document.body.style.userSelect = 'none';
            }

            last = within({ right: start.right - dx, bottom: start.bottom - dy });
            apply(last, true);
        };

        const end = (): void => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', end);
            window.removeEventListener('pointercancel', end);
            release = null;

            if (!dragged) {
                return;
            }

            document.body.style.cursor = cursor;
            document.body.style.userSelect = userSelect;
            apply(offset, false);

            if (last) {
                store(storageKey, last);
            }

            window.setTimeout(() => {
                dragged = false;
            }, 0);
        };

        release = end;
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);
    };

    window.addEventListener('pointerdown', press, true);
    window.addEventListener('resize', fit);

    return {
        offset: () => offset,
        wasDragged: () => dragged,
        fit,
        destroy: () => {
            release?.();
            window.removeEventListener('pointerdown', press, true);
            window.removeEventListener('resize', fit);
        },
    };
}
