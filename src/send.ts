import { FeedbackError, type FeedbackErrorKind } from './errors.js';
import {
    filesOf,
    offsetsOf,
    toChunkForm,
    toCompleteForm,
    toCreateForm,
    type FeedbackPayload,
    type UploadFile,
} from './payload.js';
import type { FeedbackResult } from './types.js';

export const DEFAULT_CHUNK_BYTES = 512 * 1024;

/** What the first and the last request count for in the progress, so feedback without files still moves along. */
export const REQUEST_WEIGHT = 64 * 1024;

const PAUSES = [400, 1200, 3000] as const;

export interface SubmitOptions {
    onProgress?: (sent: number, total: number) => void;
    pause?: (attempt: number) => Promise<void>;
}

const fields = (value: unknown): Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};

const text = (value: unknown): string =>
    typeof value === 'string' || typeof value === 'number' ? String(value) : '';

const kindOf = (status: number): FeedbackErrorKind => {
    switch (status) {
        case 422:
            return 'validation';
        case 403:
            return 'forbidden';
        case 404:
            return 'not_found';
        case 409:
            return 'conflict';
        case 429:
            return 'rate_limited';
        default:
            return 'server';
    }
};

const errorsOf = (body: Record<string, unknown>): Record<string, string[]> =>
    Object.fromEntries(
        Object.entries(fields(body.errors)).map(([field, messages]) => [
            field,
            (Array.isArray(messages) ? messages : [messages]).map(text).filter(Boolean),
        ]),
    );

const resultOf = (body: Record<string, unknown>): FeedbackResult => {
    const result = fields(body.data ?? body);

    return { id: text(result.id), status: text(result.status) };
};

const wait = (attempt: number): Promise<void> =>
    new Promise((resolve) =>
        setTimeout(resolve, PAUSES[Math.min(attempt, PAUSES.length - 1)] ?? 0),
    );

export const urlFor = (endpoint: string, key: string): string =>
    `${endpoint.replace(/\/+$/, '')}/${encodeURIComponent(key)}`;

/**
 * Posts a form without credentials and with no header beyond Accept, which keeps it a simple cross-origin request the
 * browser sends without a preflight.
 */
export async function post(url: string, body: FormData): Promise<Record<string, unknown>> {
    let response: Response;

    try {
        response = await fetch(url, {
            method: 'POST',
            body,
            credentials: 'omit',
            headers: { Accept: 'application/json' },
        });
    } catch {
        throw new FeedbackError('network');
    }

    const answer = fields(await response.json().catch(() => null));

    if (!response.ok) {
        throw new FeedbackError(
            kindOf(response.status),
            text(answer.message),
            response.status,
            errorsOf(answer),
        );
    }

    return answer;
}

const worthAnotherTry = (error: unknown): boolean =>
    error instanceof FeedbackError &&
    (error.status === null || error.status === 429 || error.status >= 500);

const refusesTheFile = (error: unknown): boolean =>
    error instanceof FeedbackError && (error.status === 413 || error.status === 422);

async function persistently<T>(
    run: () => Promise<T>,
    pause: (attempt: number) => Promise<void>,
): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
        try {
            return await run();
        } catch (error) {
            if (attempt >= PAUSES.length || !worthAnotherTry(error)) {
                throw error;
            }

            await pause(attempt);
        }
    }
}

/**
 * Sends feedback the way the server takes it: one request that makes it, then every file in pieces small enough for
 * one request, each piece tried again a few times when the network or the server stumbles, and a last request that
 * says it is all there. Progress is told in bytes, so a large video weighs as much as it takes to send. A screenshot
 * the server refuses is left out so the feedback still arrives; a video it refuses fails the sending, since leaving
 * out what somebody recorded on purpose would go unnoticed.
 */
export async function submit(
    endpoint: string,
    key: string,
    payload: FeedbackPayload,
    { onProgress, pause = wait }: SubmitOptions = {},
): Promise<FeedbackResult> {
    const base = urlFor(endpoint, key);
    const created = await post(base, toCreateForm(payload));
    const result = resultOf(created);
    const upload = fields(created.upload);
    const token = text(upload.token);
    const files: UploadFile[] = token === '' ? [] : filesOf(payload);

    if (token === '') {
        onProgress?.(1, 1);

        return result;
    }

    const chunk = Number(upload.chunk_bytes) > 0 ? Math.floor(Number(upload.chunk_bytes)) : DEFAULT_CHUNK_BYTES;
    const plan = files.map((file) => ({ file, offsets: offsetsOf(file.blob.size, chunk) }));
    const total = REQUEST_WEIGHT * 2 + files.reduce((sum, file) => sum + file.blob.size, 0);
    const point = `${base}/${encodeURIComponent(result.id)}`;
    let sent = REQUEST_WEIGHT;

    onProgress?.(sent, total);

    for (const { file, offsets } of plan) {
        for (const offset of offsets) {
            const size = Math.min(chunk, file.blob.size - offset);

            try {
                await persistently(
                    () => post(`${point}/chunks`, toChunkForm(token, file, offset, chunk)),
                    pause,
                );
            } catch (error) {
                if (file.kind !== 'screenshot' || !refusesTheFile(error)) {
                    throw error;
                }

                sent += file.blob.size - offset;
                onProgress?.(sent, total);

                break;
            }

            sent += size;
            onProgress?.(sent, total);
        }
    }

    const completed = resultOf(
        await persistently(() => post(`${point}/complete`, toCompleteForm(token)), pause),
    );

    onProgress?.(total, total);

    return { id: completed.id || result.id, status: completed.status || result.status };
}
