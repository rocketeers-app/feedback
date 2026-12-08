import type { Ref } from 'preact';
import type { Controller } from '../controller.js';
import { wordsOf, type Messages } from '../messages.js';
import type { FeedbackTheme } from '../types.js';
import { Bar } from './Bar.js';
import { Launcher, type LauncherPlace } from './Launcher.js';
import { Marks } from './Marks.js';
import { NoteBubble } from './NoteBubble.js';
import { Panel } from './Panel.js';
import type { Previews } from './previews.js';
import { Sketch } from './Sketch.js';
import { Toasts } from './Toasts.js';

export interface AppProps {
    c: Controller;
    m: Messages;
    theme: FeedbackTheme;
    shortcut: { aria: string; label: string } | null;
    previews: Previews;
    place: LauncherPlace;
    launcher: Ref<HTMLButtonElement>;
    onOpen: () => void;
}

/** Everything the widget shows, from the state of the session: one control at a time on the edge or at the bottom. */
export function App({ c, m, theme, shortcut, previews, place, launcher, onOpen }: AppProps) {
    const words = wordsOf(m);
    const open = c.open || c.isRecording;

    return (
        <div class="root" data-theme={theme}>
            <Launcher
                m={m}
                count={c.count}
                hidden={open}
                place={place}
                shortcut={shortcut}
                launcher={launcher}
                onOpen={onOpen}
            />
            {open && !c.isRecording ? <Marks c={c} words={words} /> : null}
            {open && !c.isRecording ? <NoteBubble c={c} m={m} words={words} /> : null}
            {c.isRecording ? <Sketch c={c} /> : null}
            {open && !c.sent ? <Bar c={c} m={m} words={words} previews={previews} /> : null}
            {c.panel && !c.isRecording ? <Panel c={c} m={m} words={words} previews={previews} /> : null}
            <Toasts toasts={c.toasts} />
            <div class="sr-only" role="status" aria-live="polite">
                {c.announcement}
            </div>
        </div>
    );
}
