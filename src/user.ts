import type { FeedbackUser } from './types.js';

export interface KnownUser {
    identifier: string;
    label: string | null;
}

const text = (value: unknown): string =>
    typeof value === 'string' || typeof value === 'number'
        ? String(value).trim()
        : '';

/** The signed-in user the feedback is sent as, or null when there is no identifier and so nobody to show the widget to. */
export function knownUser(user: FeedbackUser | null | undefined): KnownUser | null {
    const identifier = text(user?.identifier);

    if (identifier === '') {
        return null;
    }

    return { identifier, label: text(user?.label) || null };
}
