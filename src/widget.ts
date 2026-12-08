import { createRef, h, render } from 'preact';
import { STORAGE_KEY } from './brand.js';
import { Controller } from './controller.js';
import { draggableCorner, type CornerOffset, type DraggableCorner } from './corner.js';
import { SEND_STEP } from './draft.js';
import type { FeedbackError } from './errors.js';
import { Host } from './host.js';
import { loadMessages, messagesFor, type Locale, type Messages } from './messages.js';
import { onNavigate } from './navigation.js';
import { Picker } from './picker.js';
import { ariaShortcut, isTyping, matches, shortcutLabel, type Shortcut } from './shortcut.js';
import { appearanceCss } from './appearance.js';
import { STYLES } from './styles.js';
import type { FeedbackAppearance, FeedbackContext, FeedbackResult, FeedbackTheme, FeedbackUser } from './types.js';
import { App } from './ui/App.js';
import type { LauncherPlace } from './ui/Launcher.js';
import { Previews } from './ui/previews.js';
import { knownUser } from './user.js';

export interface WidgetOptions {
    key: string;
    endpoint: string;
    messages: Messages;
    locale: Locale;
    overrides: Partial<Messages>;
    theme: FeedbackTheme;
    accent: string;
    appearance: FeedbackAppearance | null;
    position: CornerOffset | null;
    screenshot: boolean;
    video: boolean;
    persist: boolean;
    context?: FeedbackContext | (() => FeedbackContext);
    shortcut: Shortcut | null;
    onSubmitted?: (result: FeedbackResult) => void;
    onError?: (error: FeedbackError) => void;
}

const inside = (event: Event, attribute: string): Element | null => {
    for (const node of event.composedPath()) {
        if (node instanceof Element && node.hasAttribute(attribute)) {
            return node;
        }
    }

    return null;
};

/**
 * The feedback widget for signed-in users, put together: the shadow host it lives in, the session behind it, pointing
 * at the page, and the views that show the session. It draws again whenever the session changes and, while a session
 * is open, as the page scrolls, so the marks stay on what they mark. Keys are handled here, on the window, because the
 * host keeps every key of the widget from the page. Ctrl+Enter in a note goes on: from the note beside a spot to the
 * wizard for sending, from one step of the wizard to the next, and on its last step it sends.
 */
export class Widget {
    private readonly host: Host;

    private readonly controller: Controller;

    private readonly picker: Picker;

    private readonly previews = new Previews();

    private readonly launcher = createRef<HTMLButtonElement>();

    private place: LauncherPlace;

    private drag: DraggableCorner | null = null;

    private unwatch: (() => void) | null = null;

    private unsubscribe: (() => void) | null = null;

    private mounted = false;

    private destroyed = false;

    private following = false;

    private loading: Promise<void> | null = null;

    private wantsOpen = false;

    private frame = 0;

    constructor(private readonly options: WidgetOptions) {
        this.host = new Host(STYLES + appearanceCss(options.accent, options.appearance), this.key);
        this.controller = new Controller(options, this.host.element);
        this.picker = new Picker({
            isOurs: (target) => this.host.isOurs(target),
            hover: (element) => this.controller.hover(element),
            pick: (element, extend) => this.controller.pick(element, extend),
        });
        this.place = { offset: options.position ?? { right: 0, bottom: 0 }, dragging: false };

        if (messagesFor(options.locale, options.overrides) === null) {
            this.loading = loadMessages(options.locale).then(() => {
                this.options.messages = messagesFor(options.locale, options.overrides) ?? this.options.messages;
                this.loading = null;
                this.ready();
            });
        }
    }

    /** Switches between the light and the dark look without starting over, so a session or a recording goes on. */
    setTheme(theme: FeedbackTheme): void {
        this.options.theme = theme;
        this.draw();
    }

    setUser(user: FeedbackUser | null | undefined): void {
        if (this.destroyed) {
            return;
        }

        const next = knownUser(user);
        const current = this.controller.user;

        if (current && next && current.identifier === next.identifier) {
            this.controller.rename(next);
            this.mount();

            return;
        }

        this.unmount();

        if (!next) {
            return;
        }

        this.controller.start(next);
        this.mount();
    }

    open(): void {
        if (this.mounted) {
            this.controller.openSession();
        } else if (this.loading) {
            this.wantsOpen = true;
        }
    }

    close(): void {
        if (this.mounted) {
            this.controller.hide();
        }
    }

    destroy(): void {
        this.unmount();
        this.destroyed = true;
    }

    private readonly ready = (): void => {
        if (this.controller.user) {
            this.mount();
        }

        if (this.mounted && this.wantsOpen) {
            this.wantsOpen = false;
            this.controller.openSession();
        }
    };

    private mount(): void {
        if (this.mounted || this.destroyed || this.loading) {
            return;
        }

        if (!document.body) {
            document.addEventListener('DOMContentLoaded', this.ready, { once: true });

            return;
        }

        this.mounted = true;
        this.host.mount();
        this.unsubscribe = this.controller.subscribe(this.draw);
        this.unwatch = onNavigate(() => this.controller.navigated());
        window.addEventListener('pagehide', this.controller.flush);
        document.addEventListener('visibilitychange', this.controller.flush);
        this.place = {
            offset: this.options.position ?? { right: 0, bottom: Math.round(window.innerHeight * 0.4) },
            dragging: false,
        };
        this.draw();

        const launcher = this.launcher.current;

        if (launcher) {
            this.drag = draggableCorner(launcher, {
                storageKey: STORAGE_KEY,
                initial: this.place.offset,
                margin: 0,
                onChange: (offset, dragging) => {
                    this.place = { offset, dragging };
                    this.draw();
                },
            });
            this.drag.fit();
        }
    }

    private unmount(): void {
        document.removeEventListener('DOMContentLoaded', this.ready);

        if (!this.mounted) {
            return;
        }

        this.mounted = false;
        this.picker.stop();
        this.follow(false);
        this.controller.stop();
        this.unsubscribe?.();
        this.unsubscribe = null;
        this.unwatch?.();
        this.unwatch = null;
        window.removeEventListener('pagehide', this.controller.flush);
        document.removeEventListener('visibilitychange', this.controller.flush);
        this.drag?.destroy();
        this.drag = null;
        render(null, this.host.root);
        this.previews.clear();
        this.host.unmount();
    }

    private readonly draw = (): void => {
        if (!this.mounted) {
            return;
        }

        const c = this.controller;

        if (c.pointing && c.open) {
            this.picker.start();
        } else {
            this.picker.stop();
        }

        this.follow(c.open || c.isRecording);
        render(
            h(App, {
                c,
                m: this.options.messages,
                theme: this.options.theme,
                shortcut: this.options.shortcut
                    ? { aria: ariaShortcut(this.options.shortcut), label: shortcutLabel(this.options.shortcut) }
                    : null,
                previews: this.previews,
                place: this.place,
                launcher: this.launcher,
                onOpen: this.opened,
            }),
            this.host.root,
        );
        this.previews.sweep();
    };

    private follow(on: boolean): void {
        if (on === this.following) {
            return;
        }

        this.following = on;

        if (on) {
            window.addEventListener('scroll', this.scrolled, true);
            window.addEventListener('resize', this.scrolled);
        } else {
            cancelAnimationFrame(this.frame);
            window.removeEventListener('scroll', this.scrolled, true);
            window.removeEventListener('resize', this.scrolled);
        }
    }

    private readonly opened = (): void => {
        if (!this.drag?.wasDragged()) {
            this.controller.openSession();
        }
    };

    private readonly scrolled = (): void => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(this.draw);
    };

    private readonly key = (event: KeyboardEvent, ours: boolean): void => {
        const c = this.controller;

        if (!this.mounted) {
            return;
        }

        if (event.key === 'Escape') {
            if (c.escape(ours, inside(event, 'data-bubble') !== null)) {
                event.preventDefault();
                event.stopPropagation();
            } else if (ours) {
                event.preventDefault();
            }

            return;
        }

        if (this.options.shortcut && !event.isComposing && matches(this.options.shortcut, event) && !isTyping(event)) {
            event.preventDefault();

            if (c.open) {
                c.hide();
            } else {
                c.openSession();
            }

            return;
        }

        if (!ours || event.key !== 'Enter' || event.isComposing) {
            return;
        }

        if (!event.shiftKey && !event.metaKey && !event.ctrlKey && inside(event, 'data-bubble')) {
            event.preventDefault();
            c.closeBubble();

            return;
        }

        if ((event.metaKey || event.ctrlKey) && (inside(event, 'data-note') || inside(event, 'data-focus'))) {
            event.preventDefault();

            if (inside(event, 'data-bubble')) {
                c.openPanel(c.active);
            } else if (c.currentStep !== SEND_STEP) {
                c.next();
            } else if (c.sendable) {
                void c.send();
            } else {
                c.nudge();
            }
        }
    };
}
