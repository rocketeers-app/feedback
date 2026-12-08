import { contextOf, type SpotContext } from './context.js';
import type { Focus } from './crop.js';
import type { PointedDetails, Size } from './element.js';
import { marksOf, type Mark } from './marks.js';
import { SPOT_KINDS, type SpotKind } from './names.js';
import { withDuration } from './webm.js';

export const DRAFT_LIFETIME = 24 * 60 * 60 * 1000;

export const MAX_VIDEO_SECONDS = 120;

/**
 * One spot the user pointed at: the page it was on, the elements it covers (none for the page as a whole), what they
 * said about it, what kind of thing it is and what it says, where on the page it sits, the screenshot of that page and
 * a small cut-out of it around the spot, so a list of spots does not have to decode a whole page for each. It keeps
 * what the app said about where it was made, and the lines the user drew on its screenshot.
 */
export interface Capture {
    id: string;
    url: string;
    title: string;
    viewport: Size;
    elements: PointedDetails[];
    screenshot: Blob | null;
    thumb: Blob | null;
    note: string;
    kind: SpotKind | null;
    name: string;
    focus: Focus | null;
    context: SpotContext;
    marks: Mark[];
}

export interface DraftVideo {
    blob: Blob;
    type: string;
    duration: number;
    note: string;
}

/**
 * The feedback a user is still putting together: a capture for every spot they pointed at with what they said about
 * it, at most one video, and a remark on the whole as `description`. It is kept in the browser so it outlives the
 * page, and nothing of it is sent until they send.
 */
export interface Draft {
    description: string;
    captures: Capture[];
    video: DraftVideo | null;
    updatedAt: number;
}

export interface VideoChunk {
    seq: number;
    blob: Blob;
    type: string;
    elapsed: number;
}

export const emptyDraft = (): Draft => ({
    description: '',
    captures: [],
    video: null,
    updatedAt: 0,
});

export const draftId = (key: string, identifier: string): string => `${key}:${identifier}`;

/** How many things the draft holds that the launcher counts: its captures and its video. */
export const countOf = (draft: Draft): number =>
    draft.captures.length + (draft.video ? 1 : 0);

export const isBlank = (draft: Draft): boolean =>
    countOf(draft) === 0 && draft.description.trim() === '';

/** Whether there are words anywhere in the draft: at one of the spots, with the video or in the remark on the whole. */
export const hasText = (draft: Draft): boolean =>
    draft.description.trim() !== '' ||
    (draft.video?.note.trim() ?? '') !== '' ||
    draft.captures.some((capture) => capture.note.trim() !== '');

/** The step of the wizard for sending. */
export const SEND_STEP = 'send';

export const VIDEO_STEP = 'video';

/**
 * The steps of the wizard for sending, in order: a step per spot by its id, the video when there is one, and sending
 * last, where the remark on the whole goes.
 */
export const stepsOf = (draft: Draft): string[] => [
    ...draft.captures.map((capture) => capture.id),
    ...(draft.video ? [VIDEO_STEP] : []),
    SEND_STEP,
];

export const isSendable = (draft: Draft): boolean => countOf(draft) > 0 && hasText(draft);

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

const readable = (label: unknown): string =>
    typeof label === 'string' ? label.split(' · ').slice(1).join(' · ').replace(/\s+/g, ' ').trim() : '';

const isFocus = (value: unknown): value is Focus => {
    const focus = value as Partial<Focus> | null;

    return (
        typeof focus === 'object' &&
        focus !== null &&
        [focus.x, focus.y, focus.width, focus.height, focus.page?.width, focus.page?.height].every(
            (number) => typeof number === 'number' && Number.isFinite(number),
        )
    );
};

/**
 * A capture as it was kept, brought up to date: spots kept before notes, names, cut-outs and focus existed get empty
 * ones, and a name is made from the readable part of the technical label where there is one.
 */
export function upgrade(kept: Partial<Capture> & Pick<Capture, 'id'>): Capture {
    return {
        id: kept.id,
        url: text(kept.url),
        title: text(kept.title),
        viewport: kept.viewport ?? { width: 0, height: 0 },
        elements: Array.isArray(kept.elements) ? kept.elements : [],
        screenshot: kept.screenshot ?? null,
        thumb: kept.thumb ?? null,
        note: text(kept.note),
        kind: SPOT_KINDS.includes(kept.kind as SpotKind) ? (kept.kind as SpotKind) : null,
        name: typeof kept.name === 'string' ? kept.name : readable(kept.elements?.[0]?.label),
        focus: isFocus(kept.focus) ? kept.focus : null,
        context: contextOf(kept.context),
        marks: marksOf(kept.marks),
    };
}

export const isExpired = (updatedAt: number, now: number): boolean =>
    now - updatedAt > DRAFT_LIFETIME;

export const baseType = (type: string): string =>
    (type.split(';')[0] ?? '').trim().toLowerCase() || 'video/webm';

export const newId = (): string =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * One video out of the pieces a recorder handed over, in the order they were recorded. Its length is what the last
 * piece says had passed, which is all that is known of a recording the page was taken away from.
 */
export function assembleVideo(chunks: VideoChunk[]): DraftVideo | null {
    const ordered = [...chunks]
        .filter((chunk) => chunk.blob.size > 0)
        .sort((a, b) => a.seq - b.seq);
    const last = ordered[ordered.length - 1];

    if (!last) {
        return null;
    }

    const type = baseType(ordered[0]?.type ?? last.type);

    return {
        blob: new Blob(
            ordered.map((chunk) => chunk.blob),
            { type },
        ),
        type,
        duration: Math.min(MAX_VIDEO_SECONDS, Math.max(1, Math.round(last.elapsed))),
        note: '',
    };
}

/**
 * The video of a finished or cut-off recording, ready to keep. A WebM gets its length written in on the way, since a
 * recorder leaves that out and a player cannot seek in a video that does not say how long it is.
 */
export async function sealVideo(chunks: VideoChunk[]): Promise<DraftVideo | null> {
    const video = assembleVideo(chunks);
    const elapsed = Math.max(...chunks.map((chunk) => chunk.elapsed), 0);

    if (!video || video.type !== 'video/webm') {
        return video;
    }

    return { ...video, blob: await withDuration(video.blob, elapsed || video.duration) };
}

export const formatDuration = (seconds: number): string => {
    const whole = Math.max(0, Math.floor(seconds));

    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export const pathOf = (url: string): string => {
    try {
        const parsed = new URL(url);

        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
        return url;
    }
};
