import { describe, expect, it } from 'vitest';
import {
    DRAFT_LIFETIME,
    assembleVideo,
    baseType,
    countOf,
    draftId,
    emptyDraft,
    formatDuration,
    hasText,
    isBlank,
    isExpired,
    isSendable,
    upgrade,
    pathOf,
    sealVideo,
    SEND_STEP,
    stepsOf,
    VIDEO_STEP,
    type Capture,
    type VideoChunk,
} from '../src/draft';

const capture = (id: string): Capture => ({
    id,
    url: 'https://app.example.com/orders',
    title: 'Orders',
    viewport: { width: 1440, height: 900 },
    elements: [{ selector: '#save', label: 'button · Save', text: 'Save' }],
    screenshot: null,
    thumb: null,
    note: '',
    kind: 'button',
    name: 'Save',
    focus: null,
    context: {},
    marks: [],
});

const chunk = (seq: number, text: string, elapsed: number, type = 'video/webm;codecs=vp9'): VideoChunk => ({
    seq,
    blob: new Blob([text]),
    type,
    elapsed,
});

const webm = new Uint8Array([
    0x1a, 0x45, 0xdf, 0xa3, 0x87, 0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d, 0x18, 0x53, 0x80, 0x67, 0x01,
    0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x15, 0x49, 0xa9, 0x66, 0x87, 0x2a, 0xd7, 0xb1, 0x83, 0x0f,
    0x42, 0x40, 0x1f, 0x43, 0xb6, 0x75, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff,
]);

describe('a draft', () => {
    it('is named after the key and the user it belongs to', () => {
        expect(draftId('pk_123', 'jane@example.com')).toBe('pk_123:jane@example.com');
    });

    it('counts its captures and its video', () => {
        const video = { blob: new Blob(['v']), type: 'video/webm', duration: 4, note: '' };

        expect(countOf(emptyDraft())).toBe(0);
        expect(countOf({ ...emptyDraft(), captures: [capture('a'), capture('b')] })).toBe(2);
        expect(countOf({ ...emptyDraft(), captures: [capture('a')], video })).toBe(2);
    });

    it('is blank until something is written, pointed at or recorded', () => {
        expect(isBlank(emptyDraft())).toBe(true);
        expect(isBlank({ ...emptyDraft(), description: '   ' })).toBe(true);
        expect(isBlank({ ...emptyDraft(), description: 'Hm' })).toBe(false);
        expect(isBlank({ ...emptyDraft(), captures: [capture('a')] })).toBe(false);
    });

    it('expires a day after it was last touched', () => {
        const now = 1_800_000_000_000;

        expect(isExpired(now - DRAFT_LIFETIME + 1, now)).toBe(false);
        expect(isExpired(now - DRAFT_LIFETIME - 1, now)).toBe(true);
    });
});

describe('words in a draft', () => {
    it('are in a note of a spot or in the remark, and spaces do not count', () => {
        const draft = { ...emptyDraft(), captures: [capture('a')] };

        expect(hasText(draft)).toBe(false);
        expect(isSendable(draft)).toBe(false);
        expect(hasText({ ...draft, description: '  ' })).toBe(false);
        expect(isSendable({ ...draft, description: 'All of it.' })).toBe(true);
        expect(isSendable({ ...draft, captures: [{ ...capture('a'), note: 'This one.' }] })).toBe(true);
        expect(isSendable({ ...emptyDraft(), description: 'Words, but nothing to send them about.' })).toBe(false);
    });

    it('are with the video too', () => {
        const video = { blob: new Blob(['v']), type: 'video/webm', duration: 4, note: '  ' };
        const draft = { ...emptyDraft(), video };

        expect(hasText(draft)).toBe(false);
        expect(isSendable({ ...draft, video: { ...video, note: 'Watch the total.' } })).toBe(true);
    });
});

describe('the steps of sending', () => {
    it('are every spot in order, the video, and sending last', () => {
        const video = { blob: new Blob(['v']), type: 'video/webm', duration: 4, note: '' };

        expect(stepsOf(emptyDraft())).toEqual([SEND_STEP]);
        expect(stepsOf({ ...emptyDraft(), captures: [capture('a'), capture('b')] })).toEqual(['a', 'b', SEND_STEP]);
        expect(stepsOf({ ...emptyDraft(), captures: [capture('a')], video })).toEqual(['a', VIDEO_STEP, SEND_STEP]);
    });
});

describe('upgrade', () => {
    it('brings a capture kept before notes and names existed up to date', () => {
        const kept = {
            id: 'old',
            url: 'https://app.example.com/orders',
            title: 'Orders',
            viewport: { width: 1440, height: 900 },
            elements: [{ selector: '#save', label: 'button · Save', text: 'Save' }],
            screenshot: null,
        };

        expect(upgrade(kept)).toEqual({
            ...kept,
            thumb: null,
            note: '',
            kind: null,
            name: 'Save',
            focus: null,
            context: {},
            marks: [],
        });
    });

    it('keeps what a current capture holds, and drops a kind or focus it cannot read', () => {
        const focus = { x: 1, y: 2, width: 3, height: 4, page: { width: 100, height: 200 } };

        expect(upgrade({ ...capture('a'), note: 'Hi', focus }).focus).toEqual(focus);
        expect(upgrade({ ...capture('a'), note: 'Hi', focus }).note).toBe('Hi');
        expect(upgrade({ ...capture('a'), kind: 'nonsense' as never }).kind).toBeNull();
        expect(upgrade({ ...capture('a'), focus: { x: 'no' } as never }).focus).toBeNull();
    });

    it('keeps the context and the marks of a capture, and drops what it cannot read', () => {
        const kept = upgrade({
            ...capture('a'),
            context: { component: 'orders/index', team: 'acme', '': 'nameless', bad: '' },
            marks: [
                { tool: 'arrow', points: [[1, 2], [30, 40]] },
                { tool: 'laser', points: [[1, 2]] },
                { tool: 'pen', points: [[1, 'x']] },
            ] as never,
        });

        expect(kept.context).toEqual({ component: 'orders/index', team: 'acme' });
        expect(kept.marks).toEqual([{ tool: 'arrow', points: [[1, 2], [30, 40]] }]);
    });
});

describe('assembleVideo', () => {
    it('joins the pieces in the order they were recorded', async () => {
        const video = assembleVideo([chunk(2, 'c', 3.2), chunk(0, 'a', 1), chunk(1, 'b', 2)]);

        expect(await video?.blob.text()).toBe('abc');
        expect(video?.type).toBe('video/webm');
        expect(video?.blob.type).toBe('video/webm');
        expect(video?.duration).toBe(3);
        expect(video?.note).toBe('');
    });

    it('takes its length from the last piece, inside a second and two minutes', () => {
        expect(assembleVideo([chunk(0, 'a', 0.2)])?.duration).toBe(1);
        expect(assembleVideo([chunk(0, 'a', 46.6)])?.duration).toBe(47);
        expect(assembleVideo([chunk(0, 'a', 500)])?.duration).toBe(120);
    });

    it('is nothing without a piece that holds something', () => {
        expect(assembleVideo([])).toBeNull();
        expect(assembleVideo([chunk(0, '', 1)])).toBeNull();
    });
});

describe('sealVideo', () => {
    it('writes the length into what is left of a webm recording a page was taken away from', async () => {
        const video = await sealVideo([
            { seq: 0, blob: new Blob([webm]), type: 'video/webm;codecs=vp8', elapsed: 1 },
            { seq: 1, blob: new Blob(['more']), type: 'video/webm;codecs=vp8', elapsed: 2.4 },
        ]);
        const bytes = new Uint8Array((await video?.blob.arrayBuffer()) ?? new ArrayBuffer(0));
        const at = bytes.findIndex(
            (byte, index) => byte === 0x44 && bytes[index + 1] === 0x89 && bytes[index + 2] === 0x88,
        );

        expect(video?.duration).toBe(2);
        expect(video?.blob.type).toBe('video/webm');
        expect(video?.blob.size).toBe(webm.length + 4 + 18);
        expect(new DataView(bytes.buffer, at + 3, 8).getFloat64(0)).toBe(2_400);
        expect(new TextDecoder().decode(bytes.subarray(bytes.length - 4))).toBe('more');
    });

    it('leaves an mp4 recording as it was', async () => {
        const video = await sealVideo([chunk(0, 'ftyp', 1, 'video/mp4;codecs=avc1'), chunk(1, 'moof', 2)]);

        expect(video?.type).toBe('video/mp4');
        expect(await video?.blob.text()).toBe('ftypmoof');
    });

    it('is nothing when nothing was recorded', async () => {
        expect(await sealVideo([])).toBeNull();
    });
});

describe('small things', () => {
    it('strips the codecs off a type', () => {
        expect(baseType('video/webm;codecs=vp9')).toBe('video/webm');
        expect(baseType('Video/MP4; codecs="avc1"')).toBe('video/mp4');
        expect(baseType('')).toBe('video/webm');
    });

    it('writes seconds as minutes and seconds', () => {
        expect(formatDuration(0)).toBe('0:00');
        expect(formatDuration(47.9)).toBe('0:47');
        expect(formatDuration(120)).toBe('2:00');
    });

    it('shows a page by its path', () => {
        expect(pathOf('https://app.example.com/orders?tab=open#top')).toBe('/orders?tab=open#top');
        expect(pathOf('not a url')).toBe('not a url');
    });
});
