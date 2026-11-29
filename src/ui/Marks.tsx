import type { Controller } from '../controller.js';
import { rectOf, type PointerRect } from '../element.js';
import { nameFor, nameOf, type NameWords } from '../names.js';

const INSET = 3;
const TIGHT = 22;

export const unionOf = (elements: Element[]): PointerRect | null => {
    const rects = elements.filter((element) => element.isConnected).map(rectOf);

    if (rects.length === 0) {
        return null;
    }

    const left = Math.min(...rects.map((rect) => rect.x));
    const top = Math.min(...rects.map((rect) => rect.y));

    return {
        x: left,
        y: top,
        width: Math.max(...rects.map((rect) => rect.x + rect.width)) - left,
        height: Math.max(...rects.map((rect) => rect.y + rect.height)) - top,
    };
};

const boxOf = (rect: PointerRect) => ({
    left: `${rect.x - INSET}px`,
    top: `${rect.y - INSET}px`,
    width: `${rect.width + INSET * 2}px`,
    height: `${rect.height + INSET * 2}px`,
});

/**
 * The spots on the page that is open now, outlined and pinned with their number, and while pointing the element under
 * the pointer with what it would be called. They follow the page as it scrolls, and leave the page's clicks alone.
 */
export function Marks({ c, words }: { c: Controller; words: NameWords }) {
    const spots = Array.from(c.live.entries()).flatMap(([id, elements]) => {
        const number = c.numberOf(id);
        const rect = number > 0 ? unionOf(elements) : null;

        return rect ? [{ id, number, rect }] : [];
    });
    const hovered = c.pointing && c.hovered?.isConnected ? c.hovered : null;
    const hover = hovered && !spots.some(({ id }) => c.live.get(id)?.includes(hovered)) ? rectOf(hovered) : null;
    const named = hovered && hover ? nameOf(hovered) : null;

    return (
        <div aria-hidden="true">
            {spots.map(({ id, number, rect }) => (
                <div
                    key={id}
                    class={`mark${id === c.active ? ' mark-active' : ''}${rect.x < TIGHT || rect.y < TIGHT ? ' mark-tight' : ''}`}
                    style={boxOf(rect)}
                >
                    <span class="pin">{number}</span>
                </div>
            ))}
            {hover && named ? (
                <div class="mark mark-hover" style={boxOf(hover)}>
                    <span
                        class={`mark-name${hover.y + hover.height + 40 > window.innerHeight ? ' mark-name-above' : ''}`}
                    >
                        {nameFor(named.kind, named.text, words)}
                    </span>
                </div>
            ) : null}
        </div>
    );
}
