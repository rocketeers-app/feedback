import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeedbackError } from '../src/errors';
import type { FeedbackPayload } from '../src/payload';
import { DEFAULT_CHUNK_BYTES, REQUEST_WEIGHT, submit, urlFor } from '../src/send';

const endpoint = 'https://api.example.com/v1/feedback';

const payload = (overrides: Partial<FeedbackPayload> = {}): FeedbackPayload => ({
    description: 'Make this button red.',
    url: 'https://app.example.com/servers',
    title: 'Servers',
    user: { identifier: 'jane@example.com', label: null },
    captures: [
        {
            url: 'https://app.example.com/servers',
            title: 'Servers',
            viewport: { width: 1440, height: 900 },
            elements: [{ selector: '#save', label: 'button · Save', text: 'Save' }],
            note: '',
            context: {},
            screenshot: null,
        },
    ],
    video: null,
    ...overrides,
});

const json = (status: number, body: unknown): Response =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const created = (upload: unknown = null, status = 'uploading') =>
    json(201, { data: { id: 'fb_1', status }, upload });

const bytes = (size: number, type: string): Blob => new Blob([new Uint8Array(size)], { type });

type Call = { url: string; form: FormData };

const server = (answers: (Response | Error | ((call: Call) => Response))[]) => {
    const calls: Call[] = [];
    const fetch = vi.fn(async (url: string, request: RequestInit) => {
        const call = { url, form: request.body as FormData };
        const answer = answers.shift() ?? json(200, { data: { received: 0, total: 0 } });

        calls.push(call);

        if (answer instanceof Error) {
            throw answer;
        }

        return typeof answer === 'function' ? answer(call) : answer;
    });

    vi.stubGlobal('fetch', fetch);

    return { calls, fetch };
};

const caught = async (run: Promise<unknown>): Promise<FeedbackError> => {
    try {
        await run;
    } catch (error) {
        if (error instanceof FeedbackError) {
            return error;
        }
    }

    throw new Error('Expected the request to fail.');
};

const noPause = async (): Promise<void> => undefined;

afterEach(() => vi.unstubAllGlobals());

describe('urlFor', () => {
    it('puts the key behind the endpoint, whatever slashes it ends in', () => {
        expect(urlFor('https://api.example.com/v1/feedback', 'pk_123')).toBe(
            'https://api.example.com/v1/feedback/pk_123',
        );
        expect(urlFor('https://api.example.com/v1/feedback//', 'pk 1/2')).toBe(
            'https://api.example.com/v1/feedback/pk%201%2F2',
        );
    });
});

describe('submit', () => {
    it('is done after one simple request when nothing follows', async () => {
        const { calls, fetch } = server([created(null, 'new')]);
        const progress = vi.fn();

        const result = await submit(endpoint, 'pk_123', payload(), { onProgress: progress });
        const request = fetch.mock.calls[0]?.[1];

        expect(result).toEqual({ id: 'fb_1', status: 'new' });
        expect(calls).toHaveLength(1);
        expect(calls[0]?.url).toBe(`${endpoint}/pk_123`);
        expect(request?.method).toBe('POST');
        expect(request?.credentials).toBe('omit');
        expect(request?.headers).toEqual({ Accept: 'application/json' });
        expect(calls[0]?.form.get('user[identifier]')).toBe('jane@example.com');
        expect(progress).toHaveBeenLastCalledWith(1, 1);
    });

    it('sends every file in pieces, in order, and tells how many bytes have gone', async () => {
        const { calls } = server([
            created({ token: 'tok', chunk_bytes: 4, expires_at: '2026-11-29T14:00:00Z' }),
            json(200, { data: { received: 4, total: 6 } }),
            json(200, { data: { received: 6, total: 6 } }),
            json(200, { data: { received: 4, total: 9 } }),
            json(200, { data: { received: 8, total: 9 } }),
            json(200, { data: { received: 9, total: 9 } }),
            json(200, { data: { id: 'fb_1', status: 'accepted' } }),
        ]);
        const progress: [number, number][] = [];

        const result = await submit(
            endpoint,
            'pk_123',
            payload({
                captures: [{ ...payload().captures[0]!, screenshot: bytes(6, 'image/jpeg') }],
                video: { blob: bytes(9, 'video/webm'), type: 'video/webm', duration: 30, note: '' },
            }),
            { onProgress: (done, total) => progress.push([done, total]), pause: noPause },
        );

        expect(result).toEqual({ id: 'fb_1', status: 'accepted' });
        expect(calls.map((call) => call.url.replace(endpoint, ''))).toEqual([
            '/pk_123',
            '/pk_123/fb_1/chunks',
            '/pk_123/fb_1/chunks',
            '/pk_123/fb_1/chunks',
            '/pk_123/fb_1/chunks',
            '/pk_123/fb_1/chunks',
            '/pk_123/fb_1/complete',
        ]);
        expect(
            calls
                .slice(1, 6)
                .map(({ form }) => [
                    form.get('kind'),
                    form.get('capture'),
                    form.get('offset'),
                    form.get('total'),
                    (form.get('chunk') as File).size,
                    form.get('token'),
                ]),
        ).toEqual([
            ['screenshot', '0', '0', '6', 4, 'tok'],
            ['screenshot', '0', '4', '6', 2, 'tok'],
            ['video', null, '0', '9', 4, 'tok'],
            ['video', null, '4', '9', 4, 'tok'],
            ['video', null, '8', '9', 1, 'tok'],
        ]);
        expect(calls[6]?.form.get('token')).toBe('tok');
        expect(calls[0]?.form.has('chunk')).toBe(false);
        expect(calls[0]?.form.get('captures[0][screenshot]')).toBe('1');
        expect(calls[0]?.form.get('video[duration]')).toBe('30');
        const total = REQUEST_WEIGHT * 2 + 6 + 9;

        expect(progress[0]).toEqual([REQUEST_WEIGHT, total]);
        expect(progress[progress.length - 1]).toEqual([total, total]);
        expect(progress.map(([sent]) => sent - REQUEST_WEIGHT)).toEqual([0, 4, 6, 10, 14, 15, REQUEST_WEIGHT + 15]);
    });

    it('sends a piece again when the network or the server stumbles', async () => {
        const pause = vi.fn(async (_attempt: number): Promise<void> => undefined);
        const { calls } = server([
            created({ token: 'tok', chunk_bytes: 100 }),
            new TypeError('Failed to fetch'),
            json(503, { message: 'Busy.' }),
            json(429, { message: 'Slow down.' }),
            json(200, { data: { received: 6, total: 6 } }),
            json(502, { message: 'Bad gateway.' }),
            json(200, { data: { id: 'fb_1', status: 'new' } }),
        ]);

        const result = await submit(
            endpoint,
            'pk_123',
            payload({ captures: [{ ...payload().captures[0]!, screenshot: bytes(6, 'image/jpeg') }] }),
            { pause },
        );

        expect(result.status).toBe('new');
        expect(calls.map((call) => call.url.split('/').pop())).toEqual([
            'pk_123',
            'chunks',
            'chunks',
            'chunks',
            'chunks',
            'complete',
            'complete',
        ]);
        expect(calls.slice(1, 5).every((call) => call.form.get('offset') === '0')).toBe(true);
        expect(pause.mock.calls.map(([attempt]) => attempt)).toEqual([0, 1, 2, 0]);
    });

    it('gives up on a piece that keeps failing', async () => {
        const { calls } = server([
            created({ token: 'tok', chunk_bytes: 100 }),
            json(500, {}),
            json(500, {}),
            json(500, {}),
            json(500, { message: 'Still down.' }),
        ]);

        const error = await caught(
            submit(
                endpoint,
                'pk_123',
                payload({ video: { blob: bytes(6, 'video/webm'), type: 'video/webm', duration: 5, note: '' } }),
                { pause: noPause },
            ),
        );

        expect(error.kind).toBe('server');
        expect(error.message).toBe('Still down.');
        expect(calls).toHaveLength(5);
    });

    it('does not make the feedback twice when making it fails', async () => {
        const { calls } = server([new TypeError('Failed to fetch')]);

        const error = await caught(submit(endpoint, 'pk_123', payload(), { pause: noPause }));

        expect(error.kind).toBe('network');
        expect(calls).toHaveLength(1);
    });

    it('leaves out a screenshot the server refuses and still completes', async () => {
        const { calls } = server([
            created({ token: 'tok', chunk_bytes: 4 }),
            json(422, { message: 'Too large.', errors: { chunk: ['Too large.'] } }),
            json(200, { data: { received: 3, total: 3 } }),
            json(200, { data: { id: 'fb_1', status: 'new' } }),
        ]);
        const progress: number[] = [];

        const result = await submit(
            endpoint,
            'pk_123',
            payload({
                captures: [
                    { ...payload().captures[0]!, screenshot: bytes(10, 'image/jpeg') },
                    { ...payload().captures[0]!, screenshot: bytes(3, 'image/jpeg') },
                ],
            }),
            { onProgress: (done) => progress.push(done), pause: noPause },
        );

        expect(result.status).toBe('new');
        expect(calls.map((call) => [call.url.split('/').pop(), call.form.get('capture')])).toEqual([
            ['pk_123', null],
            ['chunks', '0'],
            ['chunks', '1'],
            ['complete', null],
        ]);
        expect(progress.map((sent) => sent - REQUEST_WEIGHT)).toEqual([0, 10, 13, REQUEST_WEIGHT + 13]);
    });

    it('fails when the server refuses the video', async () => {
        server([
            created({ token: 'tok', chunk_bytes: 4 }),
            json(422, { message: 'The video is too long.', errors: { chunk: ['The video is too long.'] } }),
        ]);

        const error = await caught(
            submit(
                endpoint,
                'pk_123',
                payload({ video: { blob: bytes(6, 'video/webm'), type: 'video/webm', duration: 5, note: '' } }),
                { pause: noPause },
            ),
        );

        expect(error.kind).toBe('validation');
        expect(error.first()).toBe('The video is too long.');
    });

    it('falls back to its own piece size when the server names none', async () => {
        const { calls } = server([
            created({ token: 'tok' }),
            json(200, { data: { received: 1, total: 1 } }),
            json(200, { data: { id: 'fb_1', status: 'new' } }),
        ]);

        await submit(
            endpoint,
            'pk_123',
            payload({
                captures: [
                    { ...payload().captures[0]!, screenshot: bytes(DEFAULT_CHUNK_BYTES + 1, 'image/jpeg') },
                ],
            }),
            { pause: noPause },
        );

        expect(calls.filter((call) => call.url.endsWith('/chunks'))).toHaveLength(2);
    });

    it('carries the validation errors of a 422 on making it', async () => {
        server([
            json(422, {
                message: 'Write what your feedback is.',
                errors: { description: ['Write what your feedback is.'], captures: ['Point at an element first.'] },
            }),
        ]);

        const error = await caught(submit(endpoint, 'pk_123', payload()));

        expect(error.kind).toBe('validation');
        expect(error.status).toBe(422);
        expect(error.first()).toBe('Write what your feedback is.');
        expect(error.errors.captures).toEqual(['Point at an element first.']);
    });

    it.each([
        [403, 'forbidden'],
        [404, 'not_found'],
        [409, 'conflict'],
        [429, 'rate_limited'],
        [500, 'server'],
    ] as const)('tells a %i apart as %s', async (status, kind) => {
        server([json(status, { message: 'No.' })]);

        const error = await caught(submit(endpoint, 'pk_123', payload()));

        expect(error.kind).toBe(kind);
        expect(error.status).toBe(status);
        expect(error.message).toBe('No.');
    });

    it('survives an answer that is not json', async () => {
        server([new Response('<html>Bad gateway</html>', { status: 502 })]);

        const error = await caught(submit(endpoint, 'pk_123', payload()));

        expect(error.kind).toBe('server');
        expect(error.first()).toBeNull();
    });

    it('reads a result that is not wrapped as well', async () => {
        server([json(201, { id: 'fb_2', status: 'new' })]);

        expect(await submit(endpoint, 'pk_123', payload())).toEqual({ id: 'fb_2', status: 'new' });
    });
});
