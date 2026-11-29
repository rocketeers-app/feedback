import { afterEach, describe, expect, it, vi } from 'vitest';
import { canRecord, preferredType } from '../src/recorder';

afterEach(() => vi.unstubAllGlobals());

describe('preferredType', () => {
    it('takes webm when the browser can record it, since that comes a second at a time', () => {
        expect(preferredType(() => true)).toBe('video/webm;codecs=vp9');
    });

    it('goes down the list to the first type the browser can record', () => {
        expect(preferredType((type) => type === 'video/webm;codecs=vp8' || type === 'video/webm')).toBe(
            'video/webm;codecs=vp8',
        );
        expect(preferredType((type) => type.startsWith('video/mp4'))).toBe('video/mp4;codecs=avc1');
        expect(preferredType((type) => type === 'video/mp4')).toBe('video/mp4');
    });

    it('lets the browser choose when it knows none of them, or will not say', () => {
        expect(preferredType(() => false)).toBe('');
        expect(
            preferredType(() => {
                throw new Error('No.');
            }),
        ).toBe('');
    });
});

describe('canRecord', () => {
    it('cannot without screen capture and a recorder', () => {
        vi.stubGlobal('MediaRecorder', undefined);

        expect(canRecord()).toBe(false);
    });

    it('can with both in a secure context, and not outside of one', () => {
        vi.stubGlobal('MediaRecorder', function MediaRecorder() {});
        vi.stubGlobal('navigator', { mediaDevices: { getDisplayMedia: async () => null } });
        vi.stubGlobal('isSecureContext', true);

        expect(canRecord()).toBe(true);

        vi.stubGlobal('isSecureContext', false);

        expect(canRecord()).toBe(false);
    });
});
