import { ERROR_NAME } from './brand.js';

export type FeedbackErrorKind =
    | 'validation'
    | 'forbidden'
    | 'not_found'
    | 'conflict'
    | 'rate_limited'
    | 'server'
    | 'network';

const FALLBACK: Record<FeedbackErrorKind, string> = {
    validation: 'The server did not accept what was sent.',
    forbidden: 'This origin may not send to this key, or the widget is turned off.',
    not_found: 'The key is not known.',
    conflict: 'The feedback was already finished, or cannot take this file any more.',
    rate_limited: 'Too many requests in a short time.',
    server: 'The server could not take the request.',
    network: 'The request did not reach the server.',
};

export class FeedbackError extends Error {
    readonly kind: FeedbackErrorKind;

    readonly status: number | null;

    readonly errors: Record<string, string[]>;

    constructor(
        kind: FeedbackErrorKind,
        message = '',
        status: number | null = null,
        errors: Record<string, string[]> = {},
    ) {
        super(message || FALLBACK[kind]);

        this.name = ERROR_NAME;
        this.kind = kind;
        this.status = status;
        this.errors = errors;
    }

    first(): string | null {
        return Object.values(this.errors).flat()[0] ?? null;
    }
}
