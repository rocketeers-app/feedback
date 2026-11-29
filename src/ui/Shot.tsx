import type { Capture } from '../draft.js';
import { Icon } from './icons.js';
import type { Previews } from './previews.js';

/**
 * The picture of a spot: its cut-out around the spot when there is one, else the top of the screenshot of the whole
 * page, a quiet sign while it is still being taken, and an empty frame when there is none.
 */
export function Shot({
    capture,
    previews,
    busy,
    className,
    empty,
}: {
    capture: Capture;
    previews: Previews;
    busy: boolean;
    className: string;
    empty?: string;
}) {
    const thumb = previews.url(`${capture.id}:thumb`, capture.thumb);
    const url = thumb ?? previews.url(`${capture.id}:shot`, capture.screenshot);

    if (!url) {
        return (
            <span class={`${className} ${empty ? 'spot-shot-empty' : ''}`}>
                {busy ? <span class="thumb-busy" /> : empty ? <Icon name="noImage" /> : null}
                {busy || !empty ? null : empty}
            </span>
        );
    }

    return (
        <span
            class={className}
            style={{
                backgroundImage: `url("${url}")`,
                backgroundSize: 'cover',
                backgroundPosition: thumb ? 'center' : 'top center',
            }}
        >
            {busy ? <span class="thumb-busy" /> : null}
        </span>
    );
}
