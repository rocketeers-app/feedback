import type { CornerOffset } from './corner.js';
import type { FeedbackError } from './errors.js';
import type { Locale, Messages } from './messages.js';

export interface FeedbackUser {
    identifier: string;
    label?: string | null;
}

export interface FeedbackResult {
    id: string;
    status: string;
}

export type FeedbackTheme = 'auto' | 'light' | 'dark';

/** Any CSS colour for each part of the widget. What is left out keeps the widget's own. */
export interface FeedbackColors {
    /** The numbered pins, the outlines on the page and the main buttons. */
    accent?: string;
    /** Text and icons on the accent colour. */
    accentInk?: string;
    /** The background of the bar, the panel, the note and the tab. */
    surface?: string;
    /** The background of fields, hovered buttons and pictures inside those. */
    raised?: string;
    /** Text. */
    ink?: string;
    /** Secondary text and icons. */
    muted?: string;
    /** Borders and dividers. */
    line?: string;
}

/**
 * How the widget looks in an app. The colours at the top are for the light theme and those under `dark` for the dark
 * one; the font and the roundness hold in both.
 */
export interface FeedbackAppearance extends FeedbackColors {
    /** A CSS font-family. The font itself has to be loaded by the page. */
    font?: string;
    /** The corner radius of buttons and fields in pixels, 0 to 24. Larger surfaces scale along. */
    radius?: number;
    dark?: FeedbackColors;
}

/**
 * What the app says about where a spot was made, such as the page component, the team or the release. Values are
 * cut to text; a function is asked again for every spot, so it can follow the page the user is on.
 */
export type FeedbackContext = Record<string, string | number | boolean | null | undefined>;

export interface FeedbackOptions {
    key: string;
    user: FeedbackUser | null;
    endpoint?: string;
    locale?: Locale;
    messages?: Partial<Messages>;
    theme?: FeedbackTheme;
    accent?: string;
    appearance?: FeedbackAppearance;
    position?: CornerOffset;
    screenshot?: boolean;
    video?: boolean;
    persist?: boolean;
    context?: FeedbackContext | (() => FeedbackContext);
    shortcut?: string | null;
    onSubmitted?: (result: FeedbackResult) => void;
    onError?: (error: FeedbackError) => void;
}

export interface FeedbackInstance {
    setUser(user: FeedbackUser | null): void;
    setTheme(theme: FeedbackTheme): void;
    open(): void;
    close(): void;
    destroy(): void;
}
