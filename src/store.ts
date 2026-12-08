import { DATABASE_NAME, DRAFT_STORE, FILE_STORE } from './brand.js';
import {
    DRAFT_LIFETIME,
    isBlank,
    isExpired,
    upgrade,
    type Capture,
    type Draft,
    type VideoChunk,
} from './draft.js';

type CaptureMeta = Omit<Capture, 'screenshot' | 'thumb'>;

export interface MetaRecord {
    id: string;
    description: string;
    captures: CaptureMeta[];
    video: { type: string; duration: number; note?: string } | null;
    updatedAt: number;
}

export interface FileRecord {
    draft: string;
    name: string;
    blob: Blob;
    at: number;
    seq?: number;
    type?: string;
    elapsed?: number;
}

/**
 * Where drafts are kept, as the few operations a draft store needs: one small record per draft with what was written
 * and pointed at, and the screenshots, the video and the pieces of a running recording as files beside it.
 */
export interface Backend {
    meta(id: string): Promise<MetaRecord | null>;
    metas(): Promise<MetaRecord[]>;
    putMeta(record: MetaRecord): Promise<void>;
    deleteMeta(id: string): Promise<void>;
    files(id: string): Promise<FileRecord[]>;
    filesBefore(before: number): Promise<[draft: string, name: string][]>;
    putFile(record: FileRecord): Promise<void>;
    deleteFile(id: string, name: string): Promise<void>;
    deleteFiles(id: string): Promise<void>;
}

export interface DraftStore {
    load(id: string): Promise<Draft | null>;
    save(id: string, draft: Draft): Promise<void>;
    remove(id: string): Promise<void>;
    prune(): Promise<void>;
    appendChunk(id: string, chunk: VideoChunk): Promise<void>;
    chunks(id: string): Promise<VideoChunk[]>;
    clearChunks(id: string): Promise<void>;
}

const VIDEO = 'video';
const SHOT = 'shot:';
const THUMB = 'thumb:';
const CHUNK = 'chunk:';

const shotName = (capture: string): string => `${SHOT}${capture}`;

const thumbName = (capture: string): string => `${THUMB}${capture}`;

const chunkName = (seq: number): string => `${CHUNK}${String(seq).padStart(6, '0')}`;

const isChunk = (file: FileRecord): boolean => file.name.startsWith(CHUNK);

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * Drafts on top of a backend. A save writes the small record every time but a file only when it changed, so typing
 * does not rewrite megabytes of screenshots, and a draft with nothing in it is taken away instead of kept empty.
 */
export function draftStore(backend: Backend, now: () => number = Date.now): DraftStore {
    const written = new Map<string, Map<string, Blob>>();

    const remove = async (id: string): Promise<void> => {
        written.delete(id);
        await backend.deleteMeta(id);
        await backend.deleteFiles(id);
    };

    return {
        async load(id) {
            const meta = await backend.meta(id);

            if (!meta) {
                return null;
            }

            if (isExpired(meta.updatedAt, now())) {
                await remove(id);

                return null;
            }

            const blobs = new Map(
                (await backend.files(id))
                    .filter((file) => !isChunk(file))
                    .map((file) => [file.name, file.blob]),
            );
            const video = blobs.get(VIDEO);

            written.set(id, new Map(blobs));

            return {
                description: meta.description,
                captures: meta.captures.map((capture) =>
                    upgrade({
                        ...capture,
                        screenshot: blobs.get(shotName(capture.id)) ?? null,
                        thumb: blobs.get(thumbName(capture.id)) ?? null,
                    }),
                ),
                video:
                    meta.video && video
                        ? {
                              type: meta.video.type,
                              duration: meta.video.duration,
                              note: text(meta.video.note),
                              blob: video,
                          }
                        : null,
                updatedAt: meta.updatedAt,
            };
        },

        async save(id, draft) {
            const known = written.get(id) ?? new Map<string, Blob>();
            const wanted = new Map<string, Blob>();

            if (!isBlank(draft)) {
                draft.captures.forEach((capture) => {
                    if (capture.screenshot) {
                        wanted.set(shotName(capture.id), capture.screenshot);
                    }

                    if (capture.thumb) {
                        wanted.set(thumbName(capture.id), capture.thumb);
                    }
                });

                if (draft.video) {
                    wanted.set(VIDEO, draft.video.blob);
                }
            }

            for (const [name, blob] of wanted) {
                if (known.get(name) !== blob) {
                    await backend.putFile({ draft: id, name, blob, at: now() });
                }
            }

            for (const name of known.keys()) {
                if (!wanted.has(name)) {
                    await backend.deleteFile(id, name);
                }
            }

            written.set(id, wanted);

            if (isBlank(draft)) {
                await backend.deleteMeta(id);

                return;
            }

            await backend.putMeta({
                id,
                description: draft.description,
                captures: draft.captures.map(
                    ({ id: capture, url, title, viewport, elements, note, kind, name, focus, context, marks }) => ({
                        id: capture,
                        url,
                        title,
                        viewport,
                        elements,
                        note,
                        kind,
                        name,
                        focus,
                        context,
                        marks,
                    }),
                ),
                video: draft.video
                    ? { type: draft.video.type, duration: draft.video.duration, note: draft.video.note }
                    : null,
                updatedAt: now(),
            });
        },

        remove,

        async prune() {
            const before = now() - DRAFT_LIFETIME;
            const metas = await backend.metas();
            const live = new Set<string>();

            for (const meta of metas) {
                if (isExpired(meta.updatedAt, now())) {
                    await remove(meta.id);
                } else {
                    live.add(meta.id);
                }
            }

            for (const [draft, name] of await backend.filesBefore(before)) {
                if (!live.has(draft)) {
                    await backend.deleteFile(draft, name);
                }
            }
        },

        async appendChunk(id, chunk) {
            await backend.putFile({
                draft: id,
                name: chunkName(chunk.seq),
                blob: chunk.blob,
                at: now(),
                seq: chunk.seq,
                type: chunk.type,
                elapsed: chunk.elapsed,
            });
        },

        async chunks(id) {
            return (await backend.files(id))
                .filter(isChunk)
                .map((file) => ({
                    seq: file.seq ?? 0,
                    blob: file.blob,
                    type: file.type ?? '',
                    elapsed: file.elapsed ?? 0,
                }))
                .sort((a, b) => a.seq - b.seq);
        },

        async clearChunks(id) {
            for (const file of (await backend.files(id)).filter(isChunk)) {
                await backend.deleteFile(id, file.name);
            }
        },
    };
}

export function memoryBackend(): Backend {
    const metas = new Map<string, MetaRecord>();
    const files = new Map<string, FileRecord>();
    const fileKey = (id: string, name: string): string => `${id}\u0000${name}`;

    return {
        meta: async (id) => metas.get(id) ?? null,
        metas: async () => Array.from(metas.values()),
        putMeta: async (record) => void metas.set(record.id, record),
        deleteMeta: async (id) => void metas.delete(id),
        files: async (id) => Array.from(files.values()).filter((file) => file.draft === id),
        filesBefore: async (before) =>
            Array.from(files.values())
                .filter((file) => file.at < before)
                .map((file) => [file.draft, file.name]),
        putFile: async (record) => void files.set(fileKey(record.draft, record.name), record),
        deleteFile: async (id, name) => void files.delete(fileKey(id, name)),
        deleteFiles: async (id) => {
            Array.from(files.values())
                .filter((file) => file.draft === id)
                .forEach((file) => files.delete(fileKey(file.draft, file.name)));
        },
    };
}

const settled = <T>(request: IDBRequest<T>): Promise<T> =>
    new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

const finished = (transaction: IDBTransaction): Promise<void> =>
    new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });

export function indexedDbBackend(factory: IDBFactory): Backend {
    let opening: Promise<IDBDatabase> | null = null;

    const open = (): Promise<IDBDatabase> => {
        opening ??= new Promise<IDBDatabase>((resolve, reject) => {
            const request = factory.open(DATABASE_NAME, 1);

            request.onupgradeneeded = () => {
                const database = request.result;

                if (!database.objectStoreNames.contains(DRAFT_STORE)) {
                    database.createObjectStore(DRAFT_STORE, { keyPath: 'id' });
                }

                if (!database.objectStoreNames.contains(FILE_STORE)) {
                    const files = database.createObjectStore(FILE_STORE, {
                        keyPath: ['draft', 'name'],
                    });

                    files.createIndex('draft', 'draft');
                    files.createIndex('at', 'at');
                }
            };
            request.onsuccess = () => {
                const database = request.result;

                database.onversionchange = () => {
                    database.close();
                    opening = null;
                };
                resolve(database);
            };
            request.onerror = () => reject(request.error);
            request.onblocked = () => reject(new Error('The feedback database is blocked.'));
        });

        return opening;
    };

    const within = async <T>(
        store: string,
        mode: IDBTransactionMode,
        run: (store: IDBObjectStore) => Promise<T> | T,
    ): Promise<T> => {
        const transaction = (await open()).transaction(store, mode);
        const done = finished(transaction);
        const result = await run(transaction.objectStore(store));

        await done;

        return result;
    };

    return {
        meta: (id) =>
            within(DRAFT_STORE, 'readonly', async (store) => {
                const record: MetaRecord | undefined = await settled(store.get(id));

                return record ?? null;
            }),
        metas: () =>
            within(DRAFT_STORE, 'readonly', (store) => settled<MetaRecord[]>(store.getAll())),
        putMeta: (record) => within(DRAFT_STORE, 'readwrite', (store) => void store.put(record)),
        deleteMeta: (id) => within(DRAFT_STORE, 'readwrite', (store) => void store.delete(id)),
        files: (id) =>
            within(FILE_STORE, 'readonly', (store) =>
                settled<FileRecord[]>(store.index('draft').getAll(id)),
            ),
        filesBefore: (before) =>
            within(FILE_STORE, 'readonly', async (store) => {
                const keys = await settled(
                    store.index('at').getAllKeys(IDBKeyRange.upperBound(before, true)),
                );

                return keys.filter(
                    (key): key is [string, string] =>
                        Array.isArray(key) &&
                        typeof key[0] === 'string' &&
                        typeof key[1] === 'string',
                );
            }),
        putFile: (record) => within(FILE_STORE, 'readwrite', (store) => void store.put(record)),
        deleteFile: (id, name) =>
            within(FILE_STORE, 'readwrite', (store) => void store.delete([id, name])),
        deleteFiles: (id) =>
            within(FILE_STORE, 'readwrite', async (store) => {
                const keys = await settled(store.index('draft').getAllKeys(id));

                keys.forEach((key) => store.delete(key));
            }),
    };
}

const OPERATIONS = [
    'meta',
    'metas',
    'putMeta',
    'deleteMeta',
    'files',
    'filesBefore',
    'putFile',
    'deleteFile',
    'deleteFiles',
] as const satisfies readonly (keyof Backend)[];

type Operation = (...parameters: unknown[]) => Promise<unknown>;

/**
 * The first backend until it fails once, the second from then on. A browser can have IndexedDB and still refuse to
 * open it, in a private window for one, and a draft that only lasts as long as the page beats no draft at all.
 */
export function resilient(primary: Backend, fallback: Backend): Backend {
    let broken = false;

    return Object.fromEntries(
        OPERATIONS.map((name) => [
            name,
            async (...parameters: unknown[]): Promise<unknown> => {
                if (!broken) {
                    try {
                        return await (primary[name] as Operation)(...parameters);
                    } catch {
                        broken = true;
                    }
                }

                return (fallback[name] as Operation)(...parameters);
            },
        ]),
    ) as unknown as Backend;
}

const shared = memoryBackend();

const browserDatabase = (): IDBFactory | null => {
    try {
        return typeof indexedDB !== 'undefined' && indexedDB !== null ? indexedDB : null;
    } catch {
        return null;
    }
};

/**
 * The store of a widget: IndexedDB where the browser has it, memory that lasts as long as the page where it does not,
 * and memory of its own when the app asked for nothing to be kept.
 */
export function openStore(persist: boolean): DraftStore {
    if (!persist) {
        return draftStore(memoryBackend());
    }

    const factory = browserDatabase();

    return draftStore(factory ? resilient(indexedDbBackend(factory), shared) : shared);
}
