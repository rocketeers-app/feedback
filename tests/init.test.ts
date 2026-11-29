import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOST_TAG, SESSION_KEY, STORAGE_KEY } from '../src/brand';
import { init, type FeedbackInstance } from '../src/index';
import { knownUser } from '../src/user';

const jane = { identifier: 'jane@example.com', label: 'Jane Doe' };
const endpoint = 'https://app.example.com/api/v1/feedback';

let instance: FeedbackInstance | null = null;

const start = (options: Partial<Parameters<typeof init>[0]> = {}): FeedbackInstance => {
    instance = init({
        key: 'pk_123',
        user: jane,
        endpoint,
        screenshot: false,
        persist: false,
        locale: 'en',
        ...options,
    });

    return instance;
};

const hosts = (): Element[] => Array.from(document.querySelectorAll(HOST_TAG));

const shadow = (): ShadowRoot => {
    const root = hosts()[0]?.shadowRoot;

    if (!root) {
        throw new Error('There is no widget on the page.');
    }

    return root;
};

const shown = (element: Element | null | undefined): boolean => {
    for (let node: Element | null = element ?? null; node; node = node.parentElement) {
        if (node.hasAttribute('hidden')) {
            return false;
        }
    }

    return Boolean(element);
};

const nameOf = (element: Element): string =>
    (element.getAttribute('aria-label') ?? element.textContent ?? '').replace(/\s+/g, ' ').trim();

const button = (name: string): HTMLButtonElement | null =>
    Array.from(shadow().querySelectorAll('button')).find(
        (candidate) => shown(candidate) && nameOf(candidate).startsWith(name),
    ) ?? null;

const press = (name: string): void => {
    const found = button(name);

    if (!found) {
        throw new Error(`The widget shows no button named ${name}.`);
    }

    found.click();
};

const role = (name: string, label?: string): Element | null =>
    Array.from(shadow().querySelectorAll(`[role="${name}"]`)).find(
        (candidate) => label === undefined || nameOf(candidate).startsWith(label),
    ) ?? null;

const bubble = (): Element | null => shadow().querySelector('[data-bubble]');

const panel = (): Element | null => role('dialog', 'Your feedback') ?? shadow().querySelector('.panel');

const field = (label: string): HTMLTextAreaElement => {
    const found = Array.from(shadow().querySelectorAll('textarea')).find(
        (candidate) =>
            candidate.getAttribute('aria-label') === label ||
            (candidate.id !== '' && shadow().querySelector(`label[for="${candidate.id}"]`)?.textContent?.startsWith(label)),
    );

    if (!found) {
        throw new Error(`The widget shows no field named ${label}.`);
    }

    return found;
};

const write = (target: HTMLTextAreaElement, text: string): void => {
    target.value = text;
    target.dispatchEvent(new Event('input', { bubbles: true }));
};

const key = (name: string, target: EventTarget = window, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true, ...init });

    target.dispatchEvent(event);

    return event;
};

const clickOn = (element: Element, init: MouseEventInit = {}): MouseEvent => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, ...init });

    document.elementFromPoint = () => element;
    element.dispatchEvent(event);

    return event;
};

const page = (selector: string): Element => {
    const element = document.querySelector(selector);

    if (!element) {
        throw new Error(`The page has no ${selector}.`);
    }

    return element;
};

const toasts = (): string[] => Array.from(shadow().querySelectorAll('.toast')).map((toast) => nameOf(toast));

const json = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status });

const created = (status = 'new'): Response => json(201, { data: { id: 'fb_1', status }, upload: null });

const launcher = (): HTMLButtonElement | null => shadow().querySelector('.launcher');

beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.clear();
    document.documentElement.lang = '';
    document.body.innerHTML = `
        <main>
            <button id="save">Save</button>
            <button id="close" aria-label="Close dialog"><svg viewBox="0 0 10 10"><path id="close-path" d="M0 0h10"/></svg></button>
            <button id="deploy"><span id="deploy-text">Deploy now</span></button>
            <a id="docs" href="#">Docs</a>
        </main>`;
});

afterEach(() => {
    instance?.destroy();
    instance = null;
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
});

describe('knownUser', () => {
    it('needs an identifier and takes the label as optional', () => {
        expect(knownUser({ identifier: ' jane@example.com ', label: ' Jane ' })).toEqual({
            identifier: 'jane@example.com',
            label: 'Jane',
        });
        expect(knownUser({ identifier: 'jane@example.com' })).toEqual({
            identifier: 'jane@example.com',
            label: null,
        });
    });

    it('knows nobody without an identifier', () => {
        expect(knownUser(null)).toBeNull();
        expect(knownUser({ identifier: '   ' })).toBeNull();
    });
});

describe('init', () => {
    it('refuses to start without a key', () => {
        expect(() => init({ key: ' ', user: jane })).toThrow(/key/);
    });

    it('renders nothing without a user identifier', () => {
        start({ user: null });

        expect(hosts()).toHaveLength(0);
    });

    it('renders one host with the tab on the edge for a signed-in user', () => {
        start();

        expect(hosts()).toHaveLength(1);
        expect(shown(launcher())).toBe(true);
        expect(launcher()?.getAttribute('aria-label')).toBe('Feedback');
        expect(role('toolbar')).toBeNull();
    });

    it('shows and hides with the user signing in and out', () => {
        const widget = start({ user: null });

        widget.setUser(jane);
        expect(hosts()).toHaveLength(1);

        widget.setUser(null);
        expect(hosts()).toHaveLength(0);
    });

    it('replaces a widget started before', () => {
        start();
        start();

        expect(hosts()).toHaveLength(1);
    });

    it('takes everything away on destroy and stays away', () => {
        const widget = start();

        widget.open();
        widget.destroy();
        widget.setUser(jane);

        expect(hosts()).toHaveLength(0);
        expect(document.adoptedStyleSheets).toHaveLength(0);
        expect(document.querySelectorAll('style')).toHaveLength(0);
    });

    it('speaks Dutch on a Dutch page and takes overrides', () => {
        document.documentElement.lang = 'nl-NL';
        start({ locale: undefined, messages: { review: 'Nakijken' } }).open();

        expect(button('Aanwijzen')).not.toBeNull();
        expect(button('Nakijken')?.textContent).toBe('Nakijken');
    });
});

describe('a session', () => {
    it('opens a bar at the bottom from the tab, pointing right away', () => {
        start();
        launcher()?.click();

        expect(shown(launcher())).toBe(false);
        expect(role('toolbar', 'Feedback')).not.toBeNull();
        expect(button('Point')?.getAttribute('aria-pressed')).toBe('true');
        expect(shadow().querySelector('.bar-hint')?.textContent).toContain(
            'Click the part of the page you want to say something about.',
        );
        expect(button('Review and send')?.disabled).toBe(true);
    });

    it('makes a spot of what is clicked, keeps the click from the page and asks what to say about it', () => {
        const clicked = vi.fn();

        page('#save').addEventListener('click', clicked);
        start().open();

        const click = clickOn(page('#save'));

        expect(clicked).not.toHaveBeenCalled();
        expect(click.defaultPrevented).toBe(true);
        expect(bubble()?.getAttribute('aria-label')).toBe('Button “Save”');
        expect(shadow().activeElement).toBe(field('What you say about spot 1'));
        expect(button('Review spot 1')).not.toBeNull();
        expect(shadow().querySelector('.sr-only')?.textContent).toBe('Spot 1 added');
    });

    it('names what is pointed at in plain words', () => {
        start().open();

        clickOn(page('#deploy-text'));
        expect(bubble()?.getAttribute('aria-label')).toBe('Button “Deploy now”');

        clickOn(page('#close-path'));
        expect(bubble()?.getAttribute('aria-label')).toBe('Button “Close dialog”');

        clickOn(page('#docs'));
        expect(bubble()?.getAttribute('aria-label')).toBe('Link “Docs”');
        expect(shadow().textContent).not.toContain('button ·');
    });

    it('keeps the note, and goes on pointing after Done', () => {
        start().open();
        clickOn(page('#save'));
        write(field('What you say about spot 1'), 'Make this red.');
        press('Done');

        expect(bubble()).toBeNull();
        expect(button('Point')?.getAttribute('aria-pressed')).toBe('true');

        clickOn(page('#save'));
        expect(field('What you say about spot 1').value).toBe('Make this red.');
    });

    it('closes the note on Enter and keeps a new line on Shift+Enter', () => {
        start().open();
        clickOn(page('#save'));

        const note = field('What you say about spot 1');

        expect(key('Enter', note, { shiftKey: true }).defaultPrevented).toBe(false);
        expect(bubble()).not.toBeNull();
        expect(key('Enter', note).defaultPrevented).toBe(true);
        expect(bubble()).toBeNull();
    });

    it('starts a new spot when something else is clicked, keeping what was written', () => {
        start().open();
        clickOn(page('#save'));
        write(field('What you say about spot 1'), 'First.');
        clickOn(page('#docs'));

        expect(bubble()?.getAttribute('aria-label')).toBe('Link “Docs”');
        expect(field('What you say about spot 2').value).toBe('');
        expect(button('Review and send')?.textContent).toBe('Review and send2');

        clickOn(page('#save'));
        expect(field('What you say about spot 1').value).toBe('First.');
        expect(button('Review and send')?.textContent).toBe('Review and send2');
    });

    it('adds to the open spot on Shift+click and takes away again', () => {
        start().open();
        clickOn(page('#save'));
        clickOn(page('#docs'), { shiftKey: true });

        expect(bubble()?.getAttribute('aria-label')).toBe('Button “Save” and 1 more');
        expect(shadow().querySelectorAll('.mark:not(.mark-hover)')).toHaveLength(1);

        clickOn(page('#docs'), { shiftKey: true });
        expect(bubble()?.getAttribute('aria-label')).toBe('Button “Save”');
    });

    it('takes a spot away with Remove', () => {
        start().open();
        clickOn(page('#save'));
        press('Remove');

        expect(bubble()).toBeNull();
        expect(button('Review spot 1')).toBeNull();
        expect(button('Review and send')?.disabled).toBe(true);
    });

    it('closes from the inside out on Escape, and leaves the page its Escape otherwise', () => {
        start().open();
        clickOn(page('#save'));

        expect(key('Escape').defaultPrevented).toBe(true);
        expect(bubble()).toBeNull();
        expect(button('Point')?.getAttribute('aria-pressed')).toBe('true');

        expect(key('Escape').defaultPrevented).toBe(true);
        expect(button('Point')?.getAttribute('aria-pressed')).toBe('false');
        expect(role('toolbar')).not.toBeNull();

        expect(key('Escape').defaultPrevented).toBe(false);
        expect(role('toolbar')).not.toBeNull();
    });

    it('lets the page have its clicks again when pointing stops', () => {
        const clicked = vi.fn();

        page('#save').addEventListener('click', clicked);
        start().open();
        press('Point');
        clickOn(page('#save'));

        expect(clicked).toHaveBeenCalledTimes(1);
        expect(bubble()).toBeNull();
    });

    it('hides the bar and keeps the session, counted on the tab', () => {
        start().open();
        clickOn(page('#save'));
        press('Hide');

        expect(role('toolbar')).toBeNull();
        expect(shown(launcher())).toBe(true);
        expect(launcher()?.getAttribute('aria-label')).toBe('Feedback, 1 in your feedback');

        launcher()?.click();
        expect(button('Review spot 1')).not.toBeNull();
    });

    it('stops at ten spots and says why', () => {
        start().open();

        for (let index = 0; index < 10; index += 1) {
            const element = document.createElement('button');

            element.textContent = `Button ${index}`;
            document.body.appendChild(element);
            clickOn(element);
        }

        clickOn(page('#save'));

        expect(toasts()).toContain('You can point at up to 10 spots. Remove one to point at another.');
        expect(button('Review and send')?.textContent).toBe('Review and send10');
        expect(panel()).not.toBeNull();
    });

    it('closes the note and keeps the spot when the app goes to another page', () => {
        start().open();
        clickOn(page('#save'));
        write(field('What you say about spot 1'), 'Kept.');
        window.history.pushState(null, '', '/elsewhere');

        expect(bubble()).toBeNull();
        expect(button('Review spot 1')).not.toBeNull();
        expect(role('toolbar')).not.toBeNull();
    });

    it('leaves the history as it found it on destroy', () => {
        const push = window.history.pushState;

        start().destroy();

        expect(window.history.pushState).toBe(push);
    });
});

describe('the panel', () => {
    it('shows every spot in order with what was said, to change it there', () => {
        start().open();
        clickOn(page('#save'));
        write(field('What you say about spot 1'), 'First.');
        clickOn(page('#docs'));
        press('Review and send');

        const spots = Array.from(panel()?.querySelectorAll('.spot-name') ?? []).map((name) => name.textContent);

        expect(spots).toEqual(['Button “Save”', 'Link “Docs”']);
        expect(button('Point')?.getAttribute('aria-pressed')).toBe('false');

        write(field('What you say about spot 2'), 'Second.');
        expect(field('What you say about spot 2').value).toBe('Second.');
        expect(field('Overall remark')).not.toBeNull();
    });

    it('opens at the spot that was chosen in the bar', () => {
        start().open();
        clickOn(page('#save'));
        clickOn(page('#docs'));
        press('Review spot 2');

        expect(shadow().activeElement).toBe(field('What you say about spot 2'));
    });

    it('says something about the whole page without pointing at anything', () => {
        start().open();
        clickOn(page('#save'));
        press('Review and send');
        press('Say something about this whole page');

        expect(Array.from(panel()?.querySelectorAll('.spot-name') ?? []).map((name) => name.textContent)).toEqual([
            'Button “Save”',
            'This page',
        ]);
        expect(shadow().activeElement).toBe(field('What you say about spot 2'));
    });

    it('asks for words before sending, and shows where to write them', () => {
        start().open();
        clickOn(page('#save'));
        press('Review and send');

        const send = button('Send');

        expect(send?.getAttribute('aria-disabled')).toBe('true');
        expect(shadow().getElementById(send?.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
            'Write what you mean at a spot or in the overall remark.',
        );

        send?.click();
        expect(shadow().activeElement).toBe(field('What you say about spot 1'));

        write(field('Overall remark'), 'All of it.');
        expect(button('Send')?.getAttribute('aria-disabled')).toBe('false');
    });

    it('shows nothing to send once the last spot is gone', () => {
        start().open();
        clickOn(page('#save'));
        press('Review and send');
        press('Remove spot 1');

        expect(panel()?.textContent).toContain('Nothing collected yet.');
        expect(button('Send')).toBeNull();
    });

    it('discards one spot without asking, and asks before discarding more', () => {
        start().open();
        clickOn(page('#save'));
        press('Review and send');
        press('Discard all');

        expect(role('toolbar')).toBeNull();
        expect(launcher()?.getAttribute('aria-label')).toBe('Feedback');

        launcher()?.click();
        clickOn(page('#save'));
        clickOn(page('#docs'));
        press('Review and send');
        press('Discard all');

        expect(role('alertdialog')?.textContent).toContain('Discard all of this feedback?');

        press('Keep');
        expect(role('alertdialog')).toBeNull();

        press('Discard all');
        expect(key('Escape', field('Overall remark')).defaultPrevented).toBe(true);
        expect(role('alertdialog')).toBeNull();
        expect(panel()).not.toBeNull();

        press('Discard all');
        press('Discard');
        expect(launcher()?.getAttribute('aria-label')).toBe('Feedback');
    });

    it('closes on Escape from inside it', () => {
        start().open();
        clickOn(page('#save'));
        press('Review and send');
        key('Escape', field('Overall remark'));

        expect(panel()).toBeNull();
        expect(role('toolbar')).not.toBeNull();
    });
});

describe('sending', () => {
    it('sends every spot with its note and the remark as the signed-in user, then says thanks', async () => {
        const fetch = vi.fn(async (_url: string, _request: RequestInit) => created());
        const onSubmitted = vi.fn();

        vi.stubGlobal('fetch', fetch);
        start({ onSubmitted }).open();
        clickOn(page('#save'));
        write(field('What you say about spot 1'), 'Make this red.');
        clickOn(page('#docs'));
        press('Review and send');
        write(field('Overall remark'), 'And quickly.');
        press('Send');

        await vi.waitFor(() => expect(onSubmitted).toHaveBeenCalledWith({ id: 'fb_1', status: 'new' }));

        const [url, request] = fetch.mock.calls[0] ?? [];
        const body = request?.body as FormData;

        expect(url).toBe(`${endpoint}/pk_123`);
        expect(body.get('description')).toBe('And quickly.');
        expect(body.get('user[identifier]')).toBe('jane@example.com');
        expect(body.get('user[label]')).toBe('Jane Doe');
        expect(body.get('captures[0][note]')).toBe('Make this red.');
        expect(body.has('captures[1][note]')).toBe(false);
        expect(body.get('captures[0][elements][0][selector]')).toBe('#save');
        expect(body.get('captures[0][elements][0][label]')).toBe('button · Save');
        expect(body.get('captures[1][elements][0][selector]')).toBe('#docs');
        expect(body.get('captures[0][screenshot]')).toBe('0');
        expect(panel()?.textContent).toContain('Thanks, your feedback was sent.');

        press('Close');
        expect(role('toolbar')).toBeNull();
        expect(launcher()?.getAttribute('aria-label')).toBe('Feedback');
    });

    it('leaves out the remark when there is none, and the elements of a spot about the whole page', async () => {
        const fetch = vi.fn(async (_url: string, _request: RequestInit) => created());
        const onSubmitted = vi.fn();

        vi.stubGlobal('fetch', fetch);
        start({ onSubmitted }).open();
        press('Point');
        clickOn(page('#save'));
        launcher()?.click();
        clickOn(page('#save'));
        press('Review and send');
        press('Say something about this whole page');
        write(field('What you say about spot 2'), 'The page is slow.');
        press('Send');

        await vi.waitFor(() => expect(onSubmitted).toHaveBeenCalled());

        const body = fetch.mock.calls[0]?.[1]?.body as FormData;

        expect(body.has('description')).toBe(false);
        expect(body.get('captures[1][note]')).toBe('The page is slow.');
        expect(body.has('captures[1][elements][0][selector]')).toBe(false);
    });

    it('shows how far it has come in the panel and the bar', async () => {
        const gate: { open?: (response: Response) => void } = {};

        vi.stubGlobal(
            'fetch',
            vi.fn(() => new Promise<Response>((resolve) => (gate.open = resolve))),
        );
        start().open();
        clickOn(page('#save'));
        write(field('What you say about spot 1'), 'Red.');
        press('Review and send');
        press('Send');

        await vi.waitFor(() => expect(gate.open).toBeDefined());

        expect(role('progressbar')).not.toBeNull();
        expect(button('Sending…')).not.toBeNull();
        expect(field('What you say about spot 1').readOnly).toBe(true);

        gate.open?.(created());
        await vi.waitFor(() => expect(panel()?.textContent).toContain('Thanks, your feedback was sent.'));
    });

    it('puts the focus on the note the server did not take', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
                json(422, { message: 'Invalid.', errors: { 'captures.1.note': ['The note is too long.'] } }),
            ),
        );
        start().open();
        clickOn(page('#save'));
        write(field('What you say about spot 1'), 'Red.');
        clickOn(page('#docs'));
        write(field('What you say about spot 2'), 'Long.');
        press('Review and send');
        press('Send');

        await vi.waitFor(() => expect(role('alert')?.textContent).toBe('The note is too long.'));

        expect(shadow().activeElement).toBe(field('What you say about spot 2'));
        expect(field('What you say about spot 1').value).toBe('Red.');
    });

    it('keeps everything when sending fails, to try again', async () => {
        const onError = vi.fn();

        vi.stubGlobal('fetch', vi.fn(async () => json(403, { message: 'Forbidden.' })));
        start({ onError }).open();
        clickOn(page('#save'));
        write(field('What you say about spot 1'), 'Red.');
        press('Review and send');
        press('Send');

        await vi.waitFor(() =>
            expect(role('alert')?.textContent).toBe(
                'Feedback is not turned on for this site. Contact the people who run this app.',
            ),
        );

        expect(onError).toHaveBeenCalledWith(expect.objectContaining({ kind: 'forbidden' }));
        expect(button('Try again')).not.toBeNull();
        expect(field('What you say about spot 1').value).toBe('Red.');
    });

    it('sends from the note with Ctrl+Enter, and thanks in a message when the panel is closed', async () => {
        const onSubmitted = vi.fn();

        vi.stubGlobal('fetch', vi.fn(async () => created()));
        start({ onSubmitted }).open();
        clickOn(page('#save'));
        write(field('What you say about spot 1'), 'Red.');
        key('Enter', field('What you say about spot 1'), { ctrlKey: true });

        await vi.waitFor(() => expect(onSubmitted).toHaveBeenCalled());

        expect(toasts()).toContain('Thanks, your feedback was sent.');
        expect(role('toolbar')).toBeNull();
    });
});

describe('a session that outlives the page', () => {
    let serial = 0;

    const fresh = (): string => `pk_persist_${(serial += 1)}`;

    it('is picked up again by the next widget for the same user, with the bar open', async () => {
        const key = fresh();

        start({ key, persist: true }).open();
        clickOn(page('#save'));
        write(field('What you say about spot 1'), 'Remember this.');
        instance?.destroy();

        start({ key, persist: true });

        expect(role('toolbar')).not.toBeNull();
        expect(shown(launcher())).toBe(false);
        expect(button('Point')?.getAttribute('aria-pressed')).toBe('false');

        await vi.waitFor(() => expect(button('Review spot 1')).not.toBeNull());

        press('Review and send');
        expect(field('What you say about spot 1').value).toBe('Remember this.');
        expect(panel()?.querySelector('.spot-name')?.textContent).toBe('Button “Save”');
    });

    it('comes back with the tab when the bar was hidden', async () => {
        const key = fresh();

        start({ key, persist: true }).open();
        clickOn(page('#save'));
        press('Hide');
        instance?.destroy();

        start({ key, persist: true });

        await vi.waitFor(() => expect(launcher()?.getAttribute('aria-label')).toBe('Feedback, 1 in your feedback'));
        expect(role('toolbar')).toBeNull();
        expect(sessionStorage.length).toBe(0);
    });

    it('belongs to the user who started it', async () => {
        const key = fresh();

        start({ key, persist: true }).open();
        clickOn(page('#save'));
        press('Hide');
        instance?.setUser({ identifier: 'joe@example.com' });

        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(launcher()?.getAttribute('aria-label')).toBe('Feedback');

        instance?.setUser(jane);
        await vi.waitFor(() => expect(launcher()?.getAttribute('aria-label')).toBe('Feedback, 1 in your feedback'));
    });

    it('is gone for the next widget once it was discarded', async () => {
        const key = fresh();

        start({ key, persist: true }).open();
        clickOn(page('#save'));
        press('Review and send');
        press('Discard all');
        instance?.destroy();

        start({ key, persist: true });

        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(launcher()?.getAttribute('aria-label')).toBe('Feedback');
    });

    it('is not kept, nor the bar, when the app asks for nothing to be kept', async () => {
        const key = fresh();

        start({ key, persist: false }).open();
        clickOn(page('#save'));
        instance?.destroy();

        start({ key, persist: false });

        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(role('toolbar')).toBeNull();
        expect(launcher()?.getAttribute('aria-label')).toBe('Feedback');
        expect(sessionStorage.getItem(`${SESSION_KEY}:${key}:${jane.identifier}`)).toBeNull();
    });
});

describe('a video', () => {
    class FakeRecorder extends EventTarget {
        static isTypeSupported = (type: string): boolean => type.startsWith('video/webm');

        state = 'inactive';

        readonly mimeType: string;

        constructor(_stream: unknown, options: { mimeType?: string } = {}) {
            super();
            this.mimeType = options.mimeType ?? '';
        }

        start(): void {
            this.state = 'recording';
        }

        stop(): void {
            const piece = new Event('dataavailable');

            this.state = 'inactive';
            Object.assign(piece, { data: new Blob(['recorded'], { type: 'video/webm' }) });
            this.dispatchEvent(piece);
            this.dispatchEvent(new Event('stop'));
        }
    }

    const capturable = (getDisplayMedia: () => Promise<unknown>): void => {
        vi.stubGlobal('MediaRecorder', FakeRecorder);
        Object.defineProperty(navigator, 'mediaDevices', {
            configurable: true,
            value: { getDisplayMedia },
        });
    };

    const stream = () => {
        const track = Object.assign(new EventTarget(), { stop: vi.fn() });

        return { track, getTracks: () => [track], getVideoTracks: () => [track] };
    };

    afterEach(() => {
        Reflect.deleteProperty(navigator, 'mediaDevices');
    });

    it('is not offered where the browser cannot record the tab', () => {
        start().open();

        expect(button('Record')).toBeNull();
    });

    it('is not offered when the app turned it off', () => {
        capturable(async () => stream());
        start({ video: false }).open();

        expect(button('Record')).toBeNull();
    });

    it('records from the bar with a timer and a stop, and lands in the panel', async () => {
        const media = stream();

        capturable(async () => media);
        start().open();
        press('Record');

        await vi.waitFor(() => expect(role('status', 'Recording')).not.toBeNull());

        expect(role('status', 'Recording')?.textContent).toContain('0:00');
        expect(role('status', 'Recording')?.textContent).toContain('2:00');
        expect(shown(launcher())).toBe(false);
        expect(button('Point')).toBeNull();

        press('Stop');

        await vi.waitFor(() => expect(panel()).not.toBeNull());

        expect(media.track.stop).toHaveBeenCalled();
        expect(panel()?.textContent).toContain('Screen recording');
        expect(shadow().activeElement).toBe(field('Overall remark'));
        expect(button('Record')).toBeNull();
        expect(button('Review the screen recording')).not.toBeNull();
    });

    it('sends the video in pieces after the feedback is made', async () => {
        const calls: { url: string; form: FormData }[] = [];
        const onSubmitted = vi.fn();

        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, request: RequestInit) => {
                calls.push({ url, form: request.body as FormData });

                return calls.length === 1
                    ? json(201, { data: { id: 'fb_9', status: 'uploading' }, upload: { token: 'tok', chunk_bytes: 5 } })
                    : json(200, { data: { id: 'fb_9', status: 'new', received: 5, total: 8 } });
            }),
        );
        capturable(async () => stream());
        start({ onSubmitted }).open();
        press('Record');

        await vi.waitFor(() => expect(button('Stop')).not.toBeNull());
        press('Stop');
        await vi.waitFor(() => expect(panel()).not.toBeNull());

        write(field('Overall remark'), 'Watch what happens.');
        press('Send');

        await vi.waitFor(() => expect(onSubmitted).toHaveBeenCalledWith({ id: 'fb_9', status: 'new' }));

        expect(calls.map((call) => call.url.replace(endpoint, ''))).toEqual([
            '/pk_123',
            '/pk_123/fb_9/chunks',
            '/pk_123/fb_9/chunks',
            '/pk_123/fb_9/complete',
        ]);
        expect(calls[0]?.form.get('video[duration]')).toBe('1');
        expect(calls[0]?.form.get('video[type]')).toBe('video/webm');
        expect(calls[0]?.form.get('description')).toBe('Watch what happens.');
        expect(calls[0]?.form.has('captures[0][url]')).toBe(false);
        expect(calls[1]?.form.get('kind')).toBe('video');
        expect(calls[2]?.form.get('offset')).toBe('5');
    });

    it('says so quietly when the sharing is turned down', async () => {
        capturable(async () => {
            throw Object.assign(new Error('Denied'), { name: 'NotAllowedError' });
        });
        start().open();
        press('Record');

        await vi.waitFor(() =>
            expect(toasts()).toContain('The recording did not start because sharing the screen was not allowed.'),
        );

        expect(role('status', 'Recording')).toBeNull();
        expect(button('Point')).not.toBeNull();
    });

    it('can be taken out in the panel', async () => {
        capturable(async () => stream());
        start().open();
        clickOn(page('#save'));
        press('Record');

        await vi.waitFor(() => expect(button('Stop')).not.toBeNull());
        press('Stop');
        await vi.waitFor(() => expect(panel()?.textContent).toContain('Screen recording'));

        press('Remove the screen recording');

        expect(panel()?.textContent).not.toContain('Screen recording');
        expect(button('Record')).not.toBeNull();
    });
});
