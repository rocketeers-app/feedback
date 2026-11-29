/**
 * WebM before MP4: a browser hands a WebM over a second at a time, so a recording the page is taken away from is
 * kept up to that second, while Chrome holds a whole MP4 back until the recording stops and would lose all of it.
 * MP4 is for the browsers that record nothing else.
 */
const TYPES = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4;codecs=avc1',
    'video/mp4',
] as const;
const BITS_PER_SECOND = 2_000_000;
const TIMESLICE = 1000;

export type StopReason = 'stopped' | 'ended' | 'limit' | 'failed';

export interface RecordedPiece {
    blob: Blob;
    type: string;
    elapsed: number;
}

export interface RecordingHandlers {
    onPiece(piece: RecordedPiece): void;
    onStop(reason: StopReason): void;
}

export interface Recording {
    stop(): void;
    elapsed(): number;
}

/** The first of the types the widget would like to record in that this browser can, or nothing to let it choose. */
export const preferredType = (supports: (type: string) => boolean): string =>
    TYPES.find((type) => {
        try {
            return supports(type);
        } catch {
            return false;
        }
    }) ?? '';

/** Whether a page may record its own tab: only in a secure context, with screen capture and a recorder at hand. */
export const canRecord = (): boolean =>
    typeof window !== 'undefined' &&
    window.isSecureContext !== false &&
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function' &&
    typeof MediaRecorder === 'function';

/**
 * Records the tab the user picks, without sound, and hands over a piece every second so nothing is lost when the page
 * goes away mid-recording. It stops when asked to, when the user ends the sharing in the browser, or at the limit.
 * Rejects when the user turns the sharing down or the browser cannot start it.
 */
export async function record(maxSeconds: number, handlers: RecordingHandlers): Promise<Recording> {
    const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15, max: 30 } },
        audio: false,
        preferCurrentTab: true,
        selfBrowserSurface: 'include',
        surfaceSwitching: 'exclude',
        monitorTypeSurfaces: 'exclude',
    } as DisplayMediaStreamOptions);
    const release = (): void => stream.getTracks().forEach((track) => track.stop());
    let recorder: MediaRecorder;

    try {
        const type = preferredType((candidate) => MediaRecorder.isTypeSupported(candidate));

        recorder = new MediaRecorder(stream, {
            ...(type === '' ? {} : { mimeType: type }),
            videoBitsPerSecond: BITS_PER_SECOND,
        });
    } catch (error) {
        release();

        throw error;
    }

    const started = Date.now();
    const elapsed = (): number => Math.min(maxSeconds, (Date.now() - started) / 1000);
    let reason: StopReason | null = null;

    const stop = (why: StopReason): void => {
        if (reason !== null) {
            return;
        }

        reason = why;

        if (recorder.state === 'inactive') {
            finish();
        } else {
            recorder.stop();
        }
    };

    const limit = setTimeout(() => stop('limit'), maxSeconds * 1000);

    const finish = (): void => {
        clearTimeout(limit);
        release();
        handlers.onStop(reason ?? 'ended');
    };

    recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) {
            handlers.onPiece({
                blob: event.data,
                type: recorder.mimeType || event.data.type,
                elapsed: elapsed(),
            });
        }
    });
    recorder.addEventListener('stop', finish, { once: true });
    recorder.addEventListener('error', () => stop('failed'));
    stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => stop('ended')));

    try {
        recorder.start(TIMESLICE);
    } catch (error) {
        clearTimeout(limit);
        release();

        throw error;
    }

    return { stop: () => stop('stopped'), elapsed };
}
