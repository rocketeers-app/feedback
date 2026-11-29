import { describe, expect, it } from 'vitest';
import { withDuration, withDurationHead } from '../src/webm';

const UNKNOWN = [0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff];
const EBML = [0x1a, 0x45, 0xdf, 0xa3, 0x87, 0x42, 0x82, 0x84, 0x77, 0x65, 0x62, 0x6d];
const SEGMENT = [0x18, 0x53, 0x80, 0x67];
const INFO = [0x15, 0x49, 0xa9, 0x66];
const MILLISECONDS = [0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40];
const MICROSECONDS = [0x2a, 0xd7, 0xb1, 0x82, 0x03, 0xe8];
const WRITING_APP = [0x57, 0x41, 0x86, 0x43, 0x68, 0x72, 0x6f, 0x6d, 0x65];
const DURATION = [0x44, 0x89, 0x84, 0x45, 0x9c, 0x40, 0x00];
const CLUSTER = [0x1f, 0x43, 0xb6, 0x75, ...UNKNOWN, 0xe7, 0x81, 0x00, 0xa3, 0x83, 0x81, 0x00, 0x00];
const SEEK_HEAD = [0x11, 0x4d, 0x9b, 0x74, 0x80];

const info = (...children: number[][]): number[] => {
    const data = children.flat();

    return [...INFO, 0x80 | data.length, ...data];
};

const file = (segmentSize: number[], ...elements: number[][]): Uint8Array<ArrayBuffer> =>
    new Uint8Array([...EBML, ...SEGMENT, ...segmentSize, ...elements.flat()]);

const recorded = (): Uint8Array<ArrayBuffer> => file(UNKNOWN, info(MILLISECONDS, WRITING_APP), CLUSTER);

const indexOf = (bytes: Uint8Array, needle: number[], from = 0): number => {
    for (let index = from; index <= bytes.length - needle.length; index += 1) {
        if (needle.every((byte, offset) => bytes[index + offset] === byte)) {
            return index;
        }
    }

    return -1;
};

const wideSize = (bytes: Uint8Array, at: number): number =>
    Array.from(bytes.subarray(at + 1, at + 8)).reduce((value, byte) => value * 256 + byte, 0);

const durationOf = (bytes: Uint8Array): number => {
    const at = indexOf(bytes, [0x44, 0x89, 0x88]);

    return new DataView(bytes.buffer, bytes.byteOffset + at + 3, 8).getFloat64(0);
};

const patch = (bytes: Uint8Array, seconds: number): Uint8Array => {
    const patched = withDurationHead(bytes, seconds);

    if (!patched) {
        throw new Error('Expected the file to be patched.');
    }

    return new Uint8Array([...patched.bytes, ...bytes.subarray(patched.consumed)]);
};

describe('withDurationHead', () => {
    it('writes the length into the info of a recording, in its own time scale', () => {
        const original = recorded();
        const patched = patch(original, 46.5);
        const infoAt = indexOf(patched, INFO);

        expect(durationOf(patched)).toBe(46_500);
        expect(patched[infoAt + 4]).toBe(0x01);
        expect(wideSize(patched, infoAt + 4)).toBe(MILLISECONDS.length + WRITING_APP.length + 11);
        expect(patched.length).toBe(original.length + 11 + 7);
    });

    it('leaves everything around the info as it was', () => {
        const original = recorded();
        const patched = patch(original, 12);

        expect(Array.from(patched.subarray(0, EBML.length + SEGMENT.length + UNKNOWN.length))).toEqual(
            Array.from(original.subarray(0, EBML.length + SEGMENT.length + UNKNOWN.length)),
        );
        expect(Array.from(patched.subarray(patched.length - CLUSTER.length))).toEqual(CLUSTER);
        expect(indexOf(patched, WRITING_APP)).toBeGreaterThan(indexOf(patched, MILLISECONDS));
        expect(indexOf(patched, [0x44, 0x89, 0x88])).toBe(patched.length - CLUSTER.length - 11);
    });

    it('counts in the scale the file names, and in milliseconds when it names none', () => {
        expect(durationOf(patch(file(UNKNOWN, info(MICROSECONDS), CLUSTER), 2))).toBe(2_000_000);
        expect(durationOf(patch(file(UNKNOWN, info(WRITING_APP), CLUSTER), 2))).toBe(2_000);
    });

    it('makes a segment of a known size as much larger as the file grew', () => {
        const body = [...info(MILLISECONDS), ...SEEK_HEAD];
        const original = file([0x80 | body.length], info(MILLISECONDS), SEEK_HEAD);
        const patched = patch(original, 3);
        const segmentAt = indexOf(patched, SEGMENT);

        expect(patched[segmentAt + 4]).toBe(0x01);
        expect(wideSize(patched, segmentAt + 4)).toBe(body.length + 11 + 7);
        expect(patched.length - (segmentAt + 4 + 8)).toBe(body.length + 11 + 7);
        expect(durationOf(patched)).toBe(3_000);
    });

    it('does not touch a file that already says how long it is', () => {
        expect(withDurationHead(file(UNKNOWN, info(MILLISECONDS, DURATION), CLUSTER), 9)).toBeNull();
    });

    it('does not touch a file with an index in front of its info', () => {
        expect(withDurationHead(file(UNKNOWN, SEEK_HEAD, info(MILLISECONDS), CLUSTER), 9)).toBeNull();
    });

    it('does not touch what is not a recording it can read', () => {
        const mp4 = new Uint8Array([0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);

        expect(withDurationHead(mp4, 9)).toBeNull();
        expect(withDurationHead(new Uint8Array(), 9)).toBeNull();
        expect(withDurationHead(file(UNKNOWN, CLUSTER), 9)).toBeNull();
        expect(withDurationHead(recorded().subarray(0, 30), 9)).toBeNull();
        expect(withDurationHead(recorded(), 0)).toBeNull();
        expect(withDurationHead(recorded(), Number.NaN)).toBeNull();
    });
});

describe('withDuration', () => {
    it('gives back a recording of the same type with its length in it', async () => {
        const blob = new Blob([recorded()], { type: 'video/webm' });
        const patched = await withDuration(blob, 46.5);
        const bytes = new Uint8Array(await patched.arrayBuffer());

        expect(patched).not.toBe(blob);
        expect(patched.type).toBe('video/webm');
        expect(patched.size).toBe(blob.size + 18);
        expect(durationOf(bytes)).toBe(46_500);
        expect(Array.from(bytes.subarray(bytes.length - CLUSTER.length))).toEqual(CLUSTER);
    });

    it('gives back the very same recording when there is nothing it can do', async () => {
        const blob = new Blob(['not a video'], { type: 'video/webm' });

        expect(await withDuration(blob, 5)).toBe(blob);
    });
});
