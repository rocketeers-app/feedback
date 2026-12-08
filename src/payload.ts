import type { SpotContext } from './context.js';
import { baseType } from './draft.js';
import type { PointedDetails, Size } from './element.js';
import type { KnownUser } from './user.js';

export const LIMITS = {
    description: 8000,
    note: 4000,
    url: 2000,
    title: 300,
    identifier: 255,
    label: 255,
    selector: 1000,
    elementLabel: 200,
    text: 300,
    elements: 20,
    captures: 10,
    videoSeconds: 120,
} as const;

export interface CapturePayload {
    url: string;
    title: string;
    viewport: Size;
    elements: PointedDetails[];
    note: string;
    context: SpotContext;
    screenshot: Blob | null;
}

export interface VideoPayload {
    blob: Blob;
    type: string;
    duration: number;
    note: string;
}

export interface FeedbackPayload {
    description: string;
    url: string;
    title: string;
    user: KnownUser;
    captures: CapturePayload[];
    video: VideoPayload | null;
}

export interface UploadFile {
    kind: 'screenshot' | 'video';
    capture: number | null;
    blob: Blob;
}

const cut = (value: string, max: number): string => value.slice(0, max);

const captured = (payload: FeedbackPayload): CapturePayload[] =>
    payload.captures.slice(0, LIMITS.captures);

const hasVideo = (payload: FeedbackPayload): payload is FeedbackPayload & { video: VideoPayload } =>
    payload.video !== null && payload.video.blob.size > 0;

/**
 * The first request: everything about the feedback except its files, with every value cut to the length the server
 * accepts. The remark on the whole and the note of a spot or of the video are left out when empty, and so are the
 * elements of a spot about the whole page. Each capture says whether a screenshot follows, and the video is only named,
 * with what was said about it, when one does.
 */
export function toCreateForm(payload: FeedbackPayload): FormData {
    const data = new FormData();
    const title = payload.title.trim();
    const description = payload.description.trim();

    if (description !== '') {
        data.append('description', cut(description, LIMITS.description));
    }

    data.append('url', cut(payload.url, LIMITS.url));

    if (title !== '') {
        data.append('title', cut(title, LIMITS.title));
    }

    data.append('user[identifier]', cut(payload.user.identifier, LIMITS.identifier));

    if (payload.user.label) {
        data.append('user[label]', cut(payload.user.label, LIMITS.label));
    }

    captured(payload).forEach((capture, index) => {
        const field = `captures[${index}]`;

        data.append(`${field}[url]`, cut(capture.url, LIMITS.url));
        data.append(`${field}[title]`, cut(capture.title.trim(), LIMITS.title));
        data.append(`${field}[viewport][width]`, String(capture.viewport.width));
        data.append(`${field}[viewport][height]`, String(capture.viewport.height));

        Object.entries(capture.context).forEach(([key, value]) => {
            data.append(`${field}[context][${key}]`, value);
        });

        if (capture.note.trim() !== '') {
            data.append(`${field}[note]`, cut(capture.note.trim(), LIMITS.note));
        }

        capture.elements.slice(0, LIMITS.elements).forEach((element, position) => {
            data.append(`${field}[elements][${position}][selector]`, cut(element.selector, LIMITS.selector));
            data.append(`${field}[elements][${position}][label]`, cut(element.label, LIMITS.elementLabel));
            data.append(`${field}[elements][${position}][text]`, cut(element.text, LIMITS.text));
        });

        data.append(`${field}[screenshot]`, capture.screenshot && capture.screenshot.size > 0 ? '1' : '0');
    });

    if (hasVideo(payload)) {
        data.append(
            'video[duration]',
            String(Math.min(LIMITS.videoSeconds, Math.max(1, Math.round(payload.video.duration)))),
        );
        data.append('video[type]', baseType(payload.video.type || payload.video.blob.type));

        const note = payload.video.note.trim();

        if (note !== '') {
            data.append('video[note]', cut(note, LIMITS.note));
        }
    }

    return data;
}

/** The files that follow the first request, in the order they are sent: the screenshots by capture, then the video. */
export function filesOf(payload: FeedbackPayload): UploadFile[] {
    const screenshots = captured(payload).flatMap((capture, index): UploadFile[] =>
        capture.screenshot && capture.screenshot.size > 0
            ? [{ kind: 'screenshot', capture: index, blob: capture.screenshot }]
            : [],
    );

    return hasVideo(payload)
        ? [...screenshots, { kind: 'video', capture: null, blob: payload.video.blob }]
        : screenshots;
}

/** Where every piece of a file of `total` bytes starts when no piece is larger than `size`. */
export function offsetsOf(total: number, size: number): number[] {
    const step = Math.max(1, Math.floor(size));

    return Array.from({ length: Math.ceil(Math.max(0, total) / step) }, (_, index) => index * step);
}

export function toChunkForm(token: string, file: UploadFile, offset: number, size: number): FormData {
    const data = new FormData();

    data.append('token', token);
    data.append('kind', file.kind);

    if (file.kind === 'screenshot' && file.capture !== null) {
        data.append('capture', String(file.capture));
    }

    data.append('offset', String(offset));
    data.append('total', String(file.blob.size));
    data.append('chunk', file.blob.slice(offset, offset + Math.max(1, Math.floor(size))), 'chunk');

    return data;
}

export function toCompleteForm(token: string): FormData {
    const data = new FormData();

    data.append('token', token);

    return data;
}
