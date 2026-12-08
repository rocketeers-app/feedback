import { describe, expect, it, vi } from 'vitest';
import { DRAFT_LIFETIME, emptyDraft, type Capture, type Draft } from '../src/draft';
import { draftStore, memoryBackend, openStore, resilient, type Backend } from '../src/store';

const DAY = DRAFT_LIFETIME;

const capture = (id: string, screenshot: Blob | null = null): Capture => ({
    id,
    url: `https://app.example.com/${id}`,
    title: id,
    viewport: { width: 1440, height: 900 },
    elements: [{ selector: `#${id}`, label: `button · ${id}`, text: id }],
    screenshot,
    thumb: null,
    note: '',
    kind: 'button',
    name: id,
    focus: null,
    context: {},
    marks: [],
});

const draft = (overrides: Partial<Draft> = {}): Draft => ({
    ...emptyDraft(),
    description: 'The total is wrong.',
    ...overrides,
});

const clock = (start = 1_800_000_000_000) => {
    let now = start;

    return { now: () => now, forward: (by: number) => void (now += by) };
};

const watched = (): { backend: Backend; puts: string[]; deletes: string[] } => {
    const inner = memoryBackend();
    const puts: string[] = [];
    const deletes: string[] = [];

    return {
        puts,
        deletes,
        backend: {
            ...inner,
            putFile: async (record) => {
                puts.push(record.name);
                await inner.putFile(record);
            },
            deleteFile: async (id, name) => {
                deletes.push(name);
                await inner.deleteFile(id, name);
            },
        },
    };
};

describe('draftStore', () => {
    it('gives back what was saved, screenshots and video included', async () => {
        const time = clock();
        const store = draftStore(memoryBackend(), time.now);
        const shot = new Blob(['jpeg'], { type: 'image/jpeg' });
        const video = new Blob(['webm'], { type: 'video/webm' });

        await store.save(
            'pk:jane',
            draft({
                captures: [capture('one', shot), capture('two')],
                video: { blob: video, type: 'video/webm', duration: 12, note: 'Watch the total.' },
            }),
        );

        const loaded = await store.load('pk:jane');

        expect(loaded?.description).toBe('The total is wrong.');
        expect(loaded?.captures.map(({ id, url, elements }) => [id, url, elements[0]?.selector])).toEqual([
            ['one', 'https://app.example.com/one', '#one'],
            ['two', 'https://app.example.com/two', '#two'],
        ]);
        expect(loaded?.captures[0]?.screenshot).toBe(shot);
        expect(loaded?.captures[1]?.screenshot).toBeNull();
        expect(loaded?.video).toEqual({ blob: video, type: 'video/webm', duration: 12, note: 'Watch the total.' });
        expect(loaded?.updatedAt).toBe(time.now());
        expect(await store.load('pk:joe')).toBeNull();
    });

    it('keeps the note, name, focus and cut-out of every spot', async () => {
        const store = draftStore(memoryBackend());
        const thumb = new Blob(['small'], { type: 'image/jpeg' });
        const focus = { x: 10, y: 20, width: 30, height: 40, page: { width: 1440, height: 2000 } };

        await store.save(
            'pk:jane',
            draft({ captures: [{ ...capture('one'), note: 'Red.', kind: 'link', name: 'Docs', focus, thumb }] }),
        );

        const [loaded] = (await store.load('pk:jane'))?.captures ?? [];

        expect(loaded).toMatchObject({ note: 'Red.', kind: 'link', name: 'Docs', focus, thumb });
    });

    it('brings a draft kept by an earlier version up to date as it reads it', async () => {
        const backend = memoryBackend();
        const store = draftStore(backend);

        await backend.putMeta({
            id: 'pk:jane',
            description: 'Written before notes existed.',
            captures: [
                {
                    id: 'old',
                    url: 'https://app.example.com/',
                    title: 'Home',
                    viewport: { width: 1440, height: 900 },
                    elements: [{ selector: '#save', label: 'button · Save', text: 'Save' }],
                } as never,
            ],
            video: null,
            updatedAt: Date.now(),
        });

        const loaded = await store.load('pk:jane');

        expect(loaded?.description).toBe('Written before notes existed.');
        expect(loaded?.captures[0]).toMatchObject({ id: 'old', note: '', kind: null, name: 'Save', focus: null, thumb: null });
    });

    it('gives a video kept before it could have a note an empty one', async () => {
        const backend = memoryBackend();
        const store = draftStore(backend);
        const video = new Blob(['webm'], { type: 'video/webm' });

        await backend.putMeta({
            id: 'pk:jane',
            description: '',
            captures: [],
            video: { type: 'video/webm', duration: 8 },
            updatedAt: Date.now(),
        });
        await backend.putFile({ draft: 'pk:jane', name: 'video', blob: video, at: Date.now() });

        expect((await store.load('pk:jane'))?.video).toEqual({ blob: video, type: 'video/webm', duration: 8, note: '' });
    });

    it('writes a file only when it changed, so typing does not rewrite the screenshots', async () => {
        const { backend, puts, deletes } = watched();
        const store = draftStore(backend);
        const first = new Blob(['one']);
        const second = new Blob(['two']);

        await store.save('pk:jane', draft({ captures: [capture('one', first)] }));
        await store.save('pk:jane', draft({ description: 'Typing…', captures: [capture('one', first)] }));
        await store.save('pk:jane', draft({ description: 'Typing more…', captures: [capture('one', first)] }));
        expect(puts).toEqual(['shot:one']);

        await store.save('pk:jane', draft({ captures: [capture('one', first), capture('two', second)] }));
        expect(puts).toEqual(['shot:one', 'shot:two']);

        await store.save('pk:jane', draft({ captures: [capture('one', new Blob(['again'])), capture('two', second)] }));
        expect(puts).toEqual(['shot:one', 'shot:two', 'shot:one']);
        expect(deletes).toEqual([]);
        expect((await store.load('pk:jane'))?.description).toBe('The total is wrong.');
    });

    it('knows what is already stored after loading, in a new page as well', async () => {
        const { backend, puts } = watched();
        const shot = new Blob(['one']);

        await draftStore(backend).save('pk:jane', draft({ captures: [capture('one', shot)] }));

        const later = draftStore(backend);
        const loaded = await later.load('pk:jane');

        await later.save('pk:jane', { ...(loaded as Draft), description: 'Edited on the next page.' });

        expect(puts).toEqual(['shot:one']);
        expect((await later.load('pk:jane'))?.description).toBe('Edited on the next page.');
    });

    it('takes the files of a removed capture and a removed video away', async () => {
        const { backend, deletes } = watched();
        const store = draftStore(backend);

        await store.save(
            'pk:jane',
            draft({
                captures: [capture('one', new Blob(['1'])), capture('two', new Blob(['2']))],
                video: { blob: new Blob(['v']), type: 'video/webm', duration: 3, note: '' },
            }),
        );
        await store.save('pk:jane', draft({ captures: [capture('two', new Blob(['2']))] }));

        expect(deletes.sort()).toEqual(['shot:one', 'video']);
        expect((await store.load('pk:jane'))?.captures.map(({ id }) => id)).toEqual(['two']);
        expect((await store.load('pk:jane'))?.video).toBeNull();
    });

    it('keeps no draft with nothing in it, but leaves a running recording alone', async () => {
        const backend = memoryBackend();
        const store = draftStore(backend);

        await store.save('pk:jane', draft({ captures: [capture('one', new Blob(['1']))] }));
        await store.appendChunk('pk:jane', { seq: 0, blob: new Blob(['a']), type: 'video/webm', elapsed: 1 });
        await store.save('pk:jane', emptyDraft());

        expect(await store.load('pk:jane')).toBeNull();
        expect(await backend.metas()).toEqual([]);
        expect((await backend.files('pk:jane')).map(({ name }) => name)).toEqual(['chunk:000000']);
    });

    it('forgets a draft, pieces of a recording and all', async () => {
        const backend = memoryBackend();
        const store = draftStore(backend);

        await store.save('pk:jane', draft({ captures: [capture('one', new Blob(['1']))] }));
        await store.save('pk:joe', draft({ captures: [capture('one', new Blob(['1']))] }));
        await store.appendChunk('pk:jane', { seq: 0, blob: new Blob(['a']), type: 'video/webm', elapsed: 1 });
        await store.remove('pk:jane');

        expect(await store.load('pk:jane')).toBeNull();
        expect(await backend.files('pk:jane')).toEqual([]);
        expect((await store.load('pk:joe'))?.captures).toHaveLength(1);
    });

    it('does not bring back a draft that was left for more than a day', async () => {
        const time = clock();
        const backend = memoryBackend();
        const store = draftStore(backend, time.now);

        await store.save('pk:jane', draft({ captures: [capture('one', new Blob(['1']))] }));
        time.forward(DAY - 1000);
        expect(await store.load('pk:jane')).not.toBeNull();

        time.forward(2000);
        expect(await store.load('pk:jane')).toBeNull();
        expect(await backend.metas()).toEqual([]);
        expect(await backend.files('pk:jane')).toEqual([]);
    });

    it('clears out every draft older than a day when it starts, whoever it belongs to', async () => {
        const time = clock();
        const backend = memoryBackend();
        const store = draftStore(backend, time.now);

        await store.save('pk:old', draft({ captures: [capture('one', new Blob(['1']))] }));
        await store.appendChunk('pk:gone', { seq: 0, blob: new Blob(['a']), type: 'video/webm', elapsed: 1 });
        await store.save('pk:kept', draft({ captures: [capture('one', new Blob(['1']))] }));
        time.forward(DAY + 1000);
        await store.save('pk:kept', draft({ description: 'Still at it.', captures: [capture('one', new Blob(['1']))] }));
        await store.appendChunk('pk:recording', { seq: 0, blob: new Blob(['b']), type: 'video/webm', elapsed: 1 });
        await store.prune();

        expect((await backend.metas()).map(({ id }) => id)).toEqual(['pk:kept']);
        expect(await backend.files('pk:old')).toEqual([]);
        expect(await backend.files('pk:gone')).toEqual([]);
        expect((await backend.files('pk:kept')).map(({ name }) => name)).toEqual(['shot:one']);
        expect(await backend.files('pk:recording')).toHaveLength(1);
    });

    it('hands the pieces of a recording back in order and clears only those', async () => {
        const store = draftStore(memoryBackend());

        await store.save('pk:jane', draft({ captures: [capture('one', new Blob(['1']))] }));
        await store.appendChunk('pk:jane', { seq: 2, blob: new Blob(['c']), type: 'video/webm', elapsed: 3 });
        await store.appendChunk('pk:jane', { seq: 0, blob: new Blob(['a']), type: 'video/webm', elapsed: 1 });
        await store.appendChunk('pk:jane', { seq: 1, blob: new Blob(['b']), type: 'video/webm', elapsed: 2 });

        const chunks = await store.chunks('pk:jane');

        expect(chunks.map(({ seq, elapsed, type }) => [seq, elapsed, type])).toEqual([
            [0, 1, 'video/webm'],
            [1, 2, 'video/webm'],
            [2, 3, 'video/webm'],
        ]);
        expect(await Promise.all(chunks.map(({ blob }) => blob.text()))).toEqual(['a', 'b', 'c']);
        expect(await store.chunks('pk:joe')).toEqual([]);

        await store.clearChunks('pk:jane');

        expect(await store.chunks('pk:jane')).toEqual([]);
        expect((await store.load('pk:jane'))?.captures[0]?.screenshot).not.toBeNull();
    });
});

describe('resilient', () => {
    it('uses the second backend from the first failure on', async () => {
        const broken = memoryBackend();
        const fallback = memoryBackend();
        const meta = vi.spyOn(broken, 'meta');

        broken.putMeta = async () => {
            throw new Error('The database is closed.');
        };

        const store = draftStore(resilient(broken, fallback));

        await store.save('pk:jane', draft({ captures: [capture('one')] }));

        expect((await store.load('pk:jane'))?.captures).toHaveLength(1);
        expect(await fallback.metas()).toHaveLength(1);
        expect(meta).not.toHaveBeenCalled();
    });
});

describe('openStore', () => {
    it('keeps a draft for the next widget on the page when there is no database', async () => {
        await openStore(true).save('pk:shared', draft({ captures: [capture('one')] }));

        expect((await openStore(true).load('pk:shared'))?.captures).toHaveLength(1);

        await openStore(true).remove('pk:shared');
    });

    it('keeps nothing beyond its own widget when asked not to persist', async () => {
        await openStore(false).save('pk:private', draft({ captures: [capture('one')] }));

        expect(await openStore(false).load('pk:private')).toBeNull();
        expect(await openStore(true).load('pk:private')).toBeNull();
    });
});
