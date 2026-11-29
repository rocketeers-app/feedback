import type { Ref } from 'preact';
import type { CornerOffset } from '../corner.js';
import { format, type Messages } from '../messages.js';
import { Icon } from './icons.js';

export interface LauncherPlace {
    offset: CornerOffset;
    dragging: boolean;
}

/** The tab on the edge that opens a session, counting what is in the draft when there is something. */
export function Launcher({
    m,
    count,
    hidden,
    place,
    launcher,
    onOpen,
}: {
    m: Messages;
    count: number;
    hidden: boolean;
    place: LauncherPlace;
    launcher: Ref<HTMLButtonElement>;
    onOpen: () => void;
}) {
    const label = count > 0 ? `${m.launcher}, ${format(m.launcherCount, { count })}` : m.launcher;

    return (
        <button
            ref={launcher}
            type="button"
            class={`launcher${place.offset.right > 0 ? ' floating' : ''}${place.dragging ? ' dragging' : ''}`}
            style={{ right: `${place.offset.right}px`, bottom: `${place.offset.bottom}px` }}
            title={m.drag}
            aria-label={label}
            hidden={hidden}
            onClick={onOpen}
        >
            {count > 0 ? (
                <span class="pin pin-small" aria-hidden="true">
                    {count}
                </span>
            ) : null}
            <span class="launcher-mark">
                <Icon name="point" />
            </span>
            <span class="launcher-text" aria-hidden="true">
                {m.launcher}
            </span>
        </button>
    );
}
