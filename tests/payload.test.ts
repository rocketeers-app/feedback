import { describe, expect, it } from 'vitest';
import {
    LIMITS,
    filesOf,
    offsetsOf,
    toChunkForm,
    toCompleteForm,
    toCreateForm,
    type CapturePayload,
    type FeedbackPayload,
} from '../src/payload';

const capture = (overrides: Partial<CapturePayload> = {}): CapturePayload => ({
    url: 'https://app.example.com/servers?tab=sites',
    title: 'Servers',
    viewport: { width: 1440, height: 900 },
    elements: [
        { selector: 'main > button:nth-of-type(2)', label: 'button · Deploy', text: 'Deploy now' },
    ],
    note: '',
    context: {},
    screenshot: null,
    ...overrides,
});

const payload = (overrides: Partial<FeedbackPayload> = {}): FeedbackPayload => ({
    description: '  Make this button red.  ',
    url: 'https://app.example.com/orders',
    title: 'Orders',
    user: { identifier: 'jane@example.com', label: 'Jane Doe' },
    captures: [capture()],
    video: null,
    ...overrides,
});

const jpeg = (bytes: number): Blob => new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' });

describe('toCreateForm', () => {
    it('sends the context of a spot right after its window, one field per key', () => {
        const data = toCreateForm(payload({ captures: [capture({ context: { component: 'servers/index', team: 'acme' } })] }));
        const keys = Array.from(data.keys());

        expect(keys.slice(keys.indexOf('captures[0][viewport][height]') + 1, keys.indexOf('captures[0][viewport][height]') + 3)).toEqual([
            'captures[0][context][component]',
            'captures[0][context][team]',
        ]);
        expect(data.get('captures[0][context][component]')).toBe('servers/index');
    });

    it('names every field the way the server reads it, without any file', () => {
        const data = toCreateForm(payload());

        expect(Array.from(data.keys())).toEqual([
            'description',
            'url',
            'title',
            'user[identifier]',
            'user[label]',
            'captures[0][url]',
            'captures[0][title]',
            'captures[0][viewport][width]',
            'captures[0][viewport][height]',
            'captures[0][elements][0][selector]',
            'captures[0][elements][0][label]',
            'captures[0][elements][0][text]',
            'captures[0][screenshot]',
        ]);
        expect(data.get('description')).toBe('Make this button red.');
        expect(data.get('url')).toBe('https://app.example.com/orders');
        expect(data.get('captures[0][url]')).toBe('https://app.example.com/servers?tab=sites');
        expect(data.get('captures[0][title]')).toBe('Servers');
        expect(data.get('captures[0][viewport][width]')).toBe('1440');
        expect(data.get('captures[0][elements][0][selector]')).toBe('main > button:nth-of-type(2)');
        expect(data.get('captures[0][screenshot]')).toBe('0');
        expect(Array.from(data.values()).every((value) => typeof value === 'string')).toBe(true);
    });

    it('sends the note of a spot, and leaves out an empty remark and the elements of a spot about the whole page', () => {
        const data = toCreateForm(
            payload({
                description: '   ',
                captures: [capture({ note: '  Red, please.  ' }), capture({ elements: [], note: '' })],
            }),
        );

        expect(data.has('description')).toBe(false);
        expect(data.get('captures[0][note]')).toBe('Red, please.');
        expect(data.has('captures[1][note]')).toBe(false);
        expect(Array.from(data.keys()).filter((key) => key.startsWith('captures[1][elements]'))).toEqual([]);
        expect(data.get('captures[1][url]')).toBe('https://app.example.com/servers?tab=sites');
    });

    it('cuts a note to the length the server accepts', () => {
        const data = toCreateForm(payload({ captures: [capture({ note: 'x'.repeat(LIMITS.note + 10) })] }));

        expect(data.get('captures[0][note]')).toHaveLength(LIMITS.note);
    });

    it('says per capture whether a screenshot follows', () => {
        const data = toCreateForm(
            payload({
                captures: [
                    capture({ screenshot: jpeg(10) }),
                    capture({ url: 'https://app.example.com/two', screenshot: null }),
                    capture({ url: 'https://app.example.com/three', screenshot: jpeg(0) }),
                ],
            }),
        );

        expect(data.get('captures[0][screenshot]')).toBe('1');
        expect(data.get('captures[1][screenshot]')).toBe('0');
        expect(data.get('captures[2][screenshot]')).toBe('0');
        expect(data.get('captures[1][url]')).toBe('https://app.example.com/two');
    });

    it('names the video only when one follows, by whole seconds and its plain type', () => {
        expect(toCreateForm(payload()).has('video[duration]')).toBe(false);

        const data = toCreateForm(
            payload({
                captures: [],
                video: { blob: jpeg(5), type: 'video/webm;codecs=vp9', duration: 46.6, note: '' },
            }),
        );

        expect(data.get('video[duration]')).toBe('47');
        expect(data.get('video[type]')).toBe('video/webm');
        expect(data.has('captures[0][url]')).toBe(false);
    });

    it('sends what was said about the video, trimmed, and only with a video', () => {
        const video = (note: string, size = 5) =>
            toCreateForm(payload({ video: { blob: jpeg(size), type: 'video/webm', duration: 3, note } }));

        expect(video('  Watch the menu.  ').get('video[note]')).toBe('Watch the menu.');
        expect(video('x'.repeat(LIMITS.note + 10)).get('video[note]')).toHaveLength(LIMITS.note);
        expect(video('   ').has('video[note]')).toBe(false);
        expect(video('Watch.', 0).has('video[note]')).toBe(false);
    });

    it('keeps the video inside two minutes and at least a second', () => {
        const video = (duration: number) =>
            toCreateForm(payload({ video: { blob: jpeg(5), type: 'video/mp4', duration, note: '' } })).get(
                'video[duration]',
            );

        expect(video(500)).toBe(String(LIMITS.videoSeconds));
        expect(video(0.2)).toBe('1');
    });

    it('leaves out the label of a user without one, and an empty title', () => {
        const data = toCreateForm(
            payload({ title: '   ', user: { identifier: 'jane@example.com', label: null } }),
        );

        expect(data.has('user[label]')).toBe(false);
        expect(data.has('title')).toBe(false);
    });

    it('cuts every value to the length the server accepts', () => {
        const long = 'x'.repeat(10_000);
        const data = toCreateForm(
            payload({
                description: long,
                url: `https://app.example.com/${long}`,
                title: long,
                user: { identifier: long, label: long },
                captures: Array.from({ length: 14 }, () =>
                    capture({
                        url: `https://app.example.com/${long}`,
                        title: long,
                        elements: Array.from({ length: 25 }, () => ({
                            selector: long,
                            label: long,
                            text: long,
                        })),
                    }),
                ),
            }),
        );

        expect(data.get('description')).toHaveLength(LIMITS.description);
        expect(data.get('url')).toHaveLength(LIMITS.url);
        expect(data.get('title')).toHaveLength(LIMITS.title);
        expect(data.get('user[identifier]')).toHaveLength(LIMITS.identifier);
        expect(data.get('user[label]')).toHaveLength(LIMITS.label);
        expect(data.get('captures[0][url]')).toHaveLength(LIMITS.url);
        expect(data.get('captures[0][title]')).toHaveLength(LIMITS.title);
        expect(data.get('captures[0][elements][0][selector]')).toHaveLength(LIMITS.selector);
        expect(data.get('captures[0][elements][0][label]')).toHaveLength(LIMITS.elementLabel);
        expect(data.get('captures[0][elements][0][text]')).toHaveLength(LIMITS.text);
        expect(data.has('captures[0][elements][19][selector]')).toBe(true);
        expect(data.has('captures[0][elements][20][selector]')).toBe(false);
        expect(data.has('captures[9][url]')).toBe(true);
        expect(data.has('captures[10][url]')).toBe(false);
    });
});

describe('filesOf', () => {
    it('lists the screenshots by capture and the video last', () => {
        const files = filesOf(
            payload({
                captures: [capture({ screenshot: jpeg(10) }), capture(), capture({ screenshot: jpeg(20) })],
                video: { blob: jpeg(30), type: 'video/webm', duration: 12, note: '' },
            }),
        );

        expect(files.map(({ kind, capture: index, blob }) => [kind, index, blob.size])).toEqual([
            ['screenshot', 0, 10],
            ['screenshot', 2, 20],
            ['video', null, 30],
        ]);
    });

    it('has nothing to send for feedback without screenshots or a video', () => {
        expect(filesOf(payload())).toEqual([]);
    });
});

describe('offsetsOf', () => {
    it('starts a piece every so many bytes', () => {
        expect(offsetsOf(10, 4)).toEqual([0, 4, 8]);
        expect(offsetsOf(8, 4)).toEqual([0, 4]);
        expect(offsetsOf(3, 4)).toEqual([0]);
        expect(offsetsOf(0, 4)).toEqual([]);
    });

    it('never stands still on a useless piece size', () => {
        expect(offsetsOf(3, 0)).toEqual([0, 1, 2]);
    });
});

describe('toChunkForm', () => {
    it('sends one piece of a screenshot with where it belongs', async () => {
        const blob = new Blob(['0123456789'], { type: 'image/jpeg' });
        const data = toChunkForm('tok', { kind: 'screenshot', capture: 2, blob }, 4, 4);
        const chunk = data.get('chunk') as File;

        expect(Array.from(data.keys())).toEqual(['token', 'kind', 'capture', 'offset', 'total', 'chunk']);
        expect(data.get('token')).toBe('tok');
        expect(data.get('kind')).toBe('screenshot');
        expect(data.get('capture')).toBe('2');
        expect(data.get('offset')).toBe('4');
        expect(data.get('total')).toBe('10');
        expect(await chunk.text()).toBe('4567');
    });

    it('sends the last piece of a video shorter, and without a capture', async () => {
        const blob = new Blob(['0123456789'], { type: 'video/webm' });
        const data = toChunkForm('tok', { kind: 'video', capture: null, blob }, 8, 4);

        expect(data.has('capture')).toBe(false);
        expect(data.get('kind')).toBe('video');
        expect(await (data.get('chunk') as File).text()).toBe('89');
    });
});

describe('toCompleteForm', () => {
    it('carries the token and nothing else', () => {
        expect(Array.from(toCompleteForm('tok').entries())).toEqual([['token', 'tok']]);
    });
});
