import { DEFAULT_ENDPOINT, GLOBAL_NAME } from './brand.js';
import { localeOf, messagesFor } from './messages.js';
import { parseShortcut } from './shortcut.js';
import type { Messages } from './messages.js';
import type { FeedbackInstance, FeedbackOptions } from './types.js';
import { Widget } from './widget.js';

export type { CornerOffset } from './corner.js';
export { FeedbackError, type FeedbackErrorKind } from './errors.js';
export { LOCALES, type Locale, type Messages } from './messages.js';
export type {
    FeedbackAppearance,
    FeedbackColors,
    FeedbackContext,
    FeedbackInstance,
    FeedbackOptions,
    FeedbackResult,
    FeedbackTheme,
    FeedbackUser,
} from './types.js';

const DEFAULT_ACCENT = '#c2185b';

const INERT: FeedbackInstance = {
    setUser: () => undefined,
    setTheme: () => undefined,
    open: () => undefined,
    close: () => undefined,
    destroy: () => undefined,
};

let current: Widget | null = null;

/**
 * Starts the widget for the signed-in user of the page and replaces one started before. Without a user identifier
 * nothing is shown until `setUser` names one. Feedback that user was still putting together, on this page or an
 * earlier one, is picked up again. Outside of a browser, as in a server render, it does nothing.
 */
export function init(options: FeedbackOptions): FeedbackInstance {
    const key = typeof options?.key === 'string' ? options.key.trim() : '';

    if (key === '') {
        throw new Error(`${GLOBAL_NAME}: init() needs the public key of the environment as \`key\`.`);
    }

    if (typeof window === 'undefined' || typeof document === 'undefined') {
        return INERT;
    }

    current?.destroy();

    const locale = localeOf(options.locale);
    const overrides = options.messages ?? {};
    const widget = new Widget({
        key,
        endpoint: options.endpoint?.trim() || DEFAULT_ENDPOINT,
        messages: messagesFor(locale, overrides) ?? (messagesFor('en', overrides) as Messages),
        locale,
        overrides,
        theme: options.theme ?? 'auto',
        accent: options.appearance?.accent?.trim() || options.accent?.trim() || DEFAULT_ACCENT,
        appearance: options.appearance ?? null,
        position: options.position ?? null,
        screenshot: options.screenshot ?? true,
        video: options.video ?? true,
        persist: options.persist ?? true,
        context: options.context,
        shortcut: parseShortcut(options.shortcut),
        onSubmitted: options.onSubmitted,
        onError: options.onError,
    });

    current = widget;
    widget.setUser(options.user);

    return {
        setUser: (user) => widget.setUser(user),
        setTheme: (theme) => widget.setTheme(theme),
        open: () => widget.open(),
        close: () => widget.close(),
        destroy: () => {
            widget.destroy();

            if (current === widget) {
                current = null;
            }
        },
    };
}
