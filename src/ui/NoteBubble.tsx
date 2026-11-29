import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Controller } from '../controller.js';
import { cardPlacement } from '../element.js';
import { format, type Messages } from '../messages.js';
import { spotName, type NameWords } from '../names.js';
import { unionOf } from './Marks.js';

const FALLBACK = { width: 320, height: 200 };

/**
 * The note beside a spot that was just pointed at: what it is called, a field to say something about it with the
 * focus in it, and Done or Remove. It stays beside the spot as the page scrolls. What is typed is kept as it is typed.
 */
export function NoteBubble({ c, m, words }: { c: Controller; m: Messages; words: NameWords }) {
    const node = useRef<HTMLDivElement>(null);
    const field = useRef<HTMLTextAreaElement>(null);
    const capture = c.draft.captures.find((candidate) => candidate.id === c.active) ?? null;
    const anchor = capture ? unionOf(c.live.get(capture.id) ?? []) : null;
    const number = capture ? c.numberOf(capture.id) : 0;

    useLayoutEffect(() => {
        const bubble = node.current;

        if (!bubble || !anchor) {
            return;
        }

        const place = cardPlacement(
            anchor,
            { width: bubble.offsetWidth || FALLBACK.width, height: bubble.offsetHeight || FALLBACK.height },
            { width: window.innerWidth, height: window.innerHeight },
        );

        bubble.style.left = `${place.left}px`;
        bubble.style.top = `${place.top}px`;
    });

    useLayoutEffect(() => {
        field.current?.focus({ preventScroll: true });
    }, [capture?.id]);

    if (!capture || !anchor) {
        return null;
    }

    const name = spotName(capture, words);

    return (
        <div ref={node} class="bubble" role="dialog" aria-label={name} data-bubble="">
            <div class="bubble-head">
                <span class="pin" aria-hidden="true">
                    {number}
                </span>
                <span class="bubble-name" title={name}>
                    {name}
                </span>
            </div>
            <textarea
                ref={field}
                class="field"
                rows={3}
                value={capture.note}
                placeholder={m.note}
                aria-label={format(m.noteLabel, { number })}
                data-note={capture.id}
                readOnly={c.sending !== null}
                onInput={(event) => c.setNote(capture.id, event.currentTarget.value)}
            />
            <div class="bubble-foot">
                <button type="button" class="btn btn-quiet" onClick={() => c.removeCapture(capture.id)}>
                    {m.remove}
                </button>
                <button type="button" class="btn btn-primary" title={m.doneTitle} onClick={() => c.closeBubble()}>
                    {m.done}
                </button>
            </div>
        </div>
    );
}
