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

export interface FeedbackOptions {
    key: string;
    user: FeedbackUser | null;
    endpoint?: string;
    locale?: Locale;
    messages?: Partial<Messages>;
    theme?: FeedbackTheme;
    accent?: string;
    position?: CornerOffset;
    screenshot?: boolean;
    video?: boolean;
    persist?: boolean;
    onSubmitted?: (result: FeedbackResult) => void;
    onError?: (error: FeedbackError) => void;
}

export interface FeedbackInstance {
    setUser(user: FeedbackUser | null): void;
    open(): void;
    close(): void;
    destroy(): void;
}
