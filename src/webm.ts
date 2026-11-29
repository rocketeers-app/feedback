const EBML = 0x1a45dfa3;
const SEGMENT = 0x18538067;
const INFO = 0x1549a966;
const TIMECODE_SCALE = 0x2ad7b1;
const DURATION = 0x4489;
const CLUSTER = 0x1f43b675;
const SEEK_HEAD = 0x114d9b74;
const CUES = 0x1c53bb6b;

const DEFAULT_SCALE = 1_000_000;
const HEAD_BYTES = 64 * 1024;
const WIDE = 8;
const DURATION_BYTES = 11;

interface Size {
    length: number;
    value: number;
    unknown: boolean;
}

interface Element {
    id: number;
    sizeAt: number;
    size: Size;
    dataAt: number;
}

const widthOf = (first: number): number => Math.clz32(first) - 23;

const sizeAt = (bytes: Uint8Array, offset: number): Size | null => {
    const first = bytes[offset];

    if (first === undefined || first === 0) {
        return null;
    }

    const length = widthOf(first);

    if (offset + length > bytes.length) {
        return null;
    }

    const mask = 0xff >> length;
    let value = first & mask;
    let unknown = value === mask;

    for (let index = 1; index < length; index += 1) {
        const byte = bytes[offset + index] ?? 0;

        unknown = unknown && byte === 0xff;
        value = value * 256 + byte;
    }

    return { length, value, unknown };
};

const elementAt = (bytes: Uint8Array, offset: number): Element | null => {
    const first = bytes[offset];

    if (first === undefined || first === 0) {
        return null;
    }

    const length = widthOf(first);

    if (length > 4 || offset + length > bytes.length) {
        return null;
    }

    let id = 0;

    for (let index = 0; index < length; index += 1) {
        id = id * 256 + (bytes[offset + index] ?? 0);
    }

    const size = sizeAt(bytes, offset + length);

    return size
        ? { id, sizeAt: offset + length, size, dataAt: offset + length + size.length }
        : null;
};

const childOf = (bytes: Uint8Array, from: number, to: number, id: number): Element | null => {
    for (let offset = from; offset < to; ) {
        const child = elementAt(bytes, offset);

        if (!child || child.size.unknown) {
            return null;
        }

        if (child.id === id) {
            return child;
        }

        offset = child.dataAt + child.size.value;
    }

    return null;
};

const unsigned = (bytes: Uint8Array, element: Element): number => {
    let value = 0;

    for (let index = 0; index < element.size.value; index += 1) {
        value = value * 256 + (bytes[element.dataAt + index] ?? 0);
    }

    return value;
};

const wide = (value: number): Uint8Array => {
    const bytes = new Uint8Array(WIDE);
    let rest = value;

    for (let index = WIDE - 1; index > 0; index -= 1) {
        bytes[index] = rest % 256;
        rest = Math.floor(rest / 256);
    }

    bytes[0] = 0x01;

    return bytes;
};

const durationElement = (ticks: number): Uint8Array => {
    const bytes = new Uint8Array(DURATION_BYTES);

    bytes.set([0x44, 0x89, 0x88]);
    new DataView(bytes.buffer).setFloat64(3, ticks);

    return bytes;
};

const joined = (parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
    const bytes = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
    let offset = 0;

    parts.forEach((part) => {
        bytes.set(part, offset);
        offset += part.length;
    });

    return bytes;
};

/**
 * The start of a WebM file with its length written in, as the bytes that replace everything up to the end of its
 * Info element. A browser's recorder streams a WebM and so never writes how long it is, which leaves a player with
 * an endless video it cannot seek in. Null when the file already says, or is not laid out the way a recorder writes
 * one: with an index in front, adding bytes would point that index at the wrong places.
 */
export function withDurationHead(
    head: Uint8Array,
    seconds: number,
): { bytes: Uint8Array<ArrayBuffer>; consumed: number } | null {
    const ebml = elementAt(head, 0);

    if (!ebml || ebml.id !== EBML || ebml.size.unknown || !(seconds > 0)) {
        return null;
    }

    const segment = elementAt(head, ebml.dataAt + ebml.size.value);

    if (!segment || segment.id !== SEGMENT) {
        return null;
    }

    let info: Element | null = null;

    for (let offset = segment.dataAt; info === null; ) {
        const child = elementAt(head, offset);

        if (
            !child ||
            child.size.unknown ||
            child.id === CLUSTER ||
            child.id === SEEK_HEAD ||
            child.id === CUES
        ) {
            return null;
        }

        if (child.id === INFO) {
            info = child;
        } else {
            offset = child.dataAt + child.size.value;
        }
    }

    const end = info.dataAt + info.size.value;

    if (end > head.length || childOf(head, info.dataAt, end, DURATION)) {
        return null;
    }

    const scale = childOf(head, info.dataAt, end, TIMECODE_SCALE);
    const ticks = (seconds * 1_000_000_000) / ((scale ? unsigned(head, scale) : 0) || DEFAULT_SCALE);
    const grown = DURATION_BYTES + WIDE - info.size.length;

    return {
        bytes: joined([
            head.subarray(0, segment.sizeAt),
            segment.size.unknown
                ? head.subarray(segment.sizeAt, segment.dataAt)
                : wide(segment.size.value + grown),
            head.subarray(segment.dataAt, info.sizeAt),
            wide(info.size.value + DURATION_BYTES),
            head.subarray(info.dataAt, end),
            durationElement(ticks),
        ]),
        consumed: end,
    };
}

/** The same recording with its length written in, or the recording as it was when that cannot be done. */
export async function withDuration(blob: Blob, seconds: number): Promise<Blob> {
    try {
        const head = new Uint8Array(await blob.slice(0, HEAD_BYTES).arrayBuffer());
        const patched = withDurationHead(head, seconds);

        return patched
            ? new Blob([patched.bytes, blob.slice(patched.consumed)], { type: blob.type })
            : blob;
    } catch {
        return blob;
    }
}
