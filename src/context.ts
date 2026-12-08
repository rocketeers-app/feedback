import type { FeedbackContext } from './types.js';

export const CONTEXT_LIMITS = {
    keys: 10,
    key: 40,
    value: 200,
} as const;

export type SpotContext = Record<string, string>;

const KEY = /^[A-Za-z0-9_-]+$/;

/**
 * What the app says about where a spot was made, cut to what the server takes: at most ten keys of letters, digits,
 * dashes and underscores, each with a short text. Empty values and anything that is not text, a number or a
 * yes or no are left out, and a function that throws counts as saying nothing.
 */
export function contextOf(source: FeedbackContext | (() => FeedbackContext) | null | undefined): SpotContext {
    let context: unknown;

    try {
        context = typeof source === 'function' ? source() : source;
    } catch {
        return {};
    }

    if (typeof context !== 'object' || context === null || Array.isArray(context)) {
        return {};
    }

    const entries = Object.entries(context as Record<string, unknown>).flatMap(([key, value]): [string, string][] => {
        const name = key.trim().slice(0, CONTEXT_LIMITS.key);
        const text =
            typeof value === 'string'
                ? value.trim()
                : typeof value === 'number' && Number.isFinite(value)
                  ? String(value)
                  : typeof value === 'boolean'
                    ? String(value)
                    : '';

        return KEY.test(name) && text !== '' ? [[name, text.slice(0, CONTEXT_LIMITS.value)]] : [];
    });

    return Object.fromEntries(entries.slice(0, CONTEXT_LIMITS.keys));
}
