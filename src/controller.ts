import { SESSION_KEY } from './brand.js';
import { contextOf } from './context.js';
import { annotate, focusOf, shotRegion, thumbnailOf, viewFocus } from './crop.js';
import {
    countOf,
    draftId,
    emptyDraft,
    isBlank,
    isSendable,
    newId,
    sealVideo,
    SEND_STEP,
    stepsOf,
    VIDEO_STEP,
    type Capture,
    type Draft,
    type VideoChunk,
} from './draft.js';
import { describe, type PointedElement } from './element.js';
import { MAX_MARKS, type Mark } from './marks.js';
import { FeedbackError } from './errors.js';
import { format, type Messages } from './messages.js';
import { nameOf } from './names.js';
import { LIMITS, type FeedbackPayload } from './payload.js';
import { canRecord, record, type Recording, type StopReason } from './recorder.js';
import { screenshotOf } from './screenshot.js';
import type { SketchTool } from './sketch.js';
import { submit } from './send.js';
import { openStore, type DraftStore } from './store.js';
import type { FeedbackContext, FeedbackResult } from './types.js';
import type { KnownUser } from './user.js';

export interface ControllerOptions {
    key: string;
    endpoint: string;
    messages: Messages;
    accent: string;
    screenshot: boolean;
    video: boolean;
    persist: boolean;
    context?: FeedbackContext | (() => FeedbackContext);
    onSubmitted?: (result: FeedbackResult) => void;
    onError?: (error: FeedbackError) => void;
}

export interface Toast {
    id: number;
    kind: 'success' | 'error';
    text: string;
}

const CAPTURE_TIMEOUT = 10_000;
const SAVE_DELAY = 300;
const TICK = 500;
const SENT_TIME = 6_000;
const TOAST_TIME = { success: 4_000, error: 6_000 } as const;

const quietly = (): void => undefined;

/**
 * What is still being written per draft, across widgets on the page. A widget that replaces another one reads the
 * draft only after the one before it is done writing, or it would miss what was saved as that one went away.
 */
const writing = new Map<string, Promise<unknown>>();

const wasTurnedDown = (error: unknown): boolean =>
    error instanceof Error && (error.name === 'NotAllowedError' || error.name === 'AbortError');

const samePage = (a: string, b: string): boolean => {
    try {
        const first = new URL(a);
        const second = new URL(b);

        return first.origin === second.origin && first.pathname === second.pathname && first.search === second.search;
    } catch {
        return false;
    }
};

const sessionFlag = {
    read(id: string): boolean {
        try {
            return sessionStorage.getItem(`${SESSION_KEY}:${id}`) === '1';
        } catch {
            return false;
        }
    },
    write(id: string, open: boolean): void {
        try {
            if (open) {
                sessionStorage.setItem(`${SESSION_KEY}:${id}`, '1');
            } else {
                sessionStorage.removeItem(`${SESSION_KEY}:${id}`);
            }
        } catch {
            return;
        }
    },
};

/**
 * The feedback session, apart from how it looks. A session opens from the tab on the edge and stays open, from page
 * to page, until it is sent, discarded or hidden. While it is open the user points at spots on the page, each with a
 * screenshot of its own and something said about it, may record the tab once, and reviews and sends it all. The draft
 * behind it is kept in the browser, so a reload or another page picks it up again. Views read the public fields and
 * call the methods; every change is announced to the subscribers.
 */
export class Controller {
    user: KnownUser | null = null;

    draft: Draft = emptyDraft();

    open = false;

    pointing = false;

    drawing = false;

    tool: SketchTool = 'pen';

    /** The spot whose screenshot is being drawn on in the panel, if any. */
    annotating: string | null = null;

    panel = false;

    /** Where the wizard for sending is: the id of a spot, the video or sending. Any other value means the first step. */
    step: string | null = null;

    active: string | null = null;

    hovered: Element | null = null;

    confirming = false;

    sending: number | null = null;

    sent = false;

    failed = false;

    error: string | null = null;

    starting = false;

    focus: string | null = null;

    announcement = '';

    toasts: Toast[] = [];

    readonly capturing = new Set<string>();

    readonly live = new Map<string, Element[]>();

    private recording: Recording | null = null;

    private readonly store: DraftStore;

    private readonly listeners = new Set<() => void>();

    private readonly tokens = new Map<string, number>();

    private readonly pending = new Map<string, Promise<void>>();

    private readonly timers = new Set<number>();

    private id = '';

    private shots = 0;

    private toastIds = 0;

    private queue: Promise<unknown> = Promise.resolve();

    private writes: Promise<unknown> = Promise.resolve();

    private saveTimer = 0;

    private ticker = 0;

    private sentTimer = 0;

    constructor(
        private readonly options: ControllerOptions,
        private readonly host: Element,
    ) {
        this.store = openStore(options.persist);
    }

    get messages(): Messages {
        return this.options.messages;
    }

    get accent(): string {
        return this.options.accent;
    }

    get count(): number {
        return countOf(this.draft);
    }

    get sendable(): boolean {
        return isSendable(this.draft);
    }

    get isRecording(): boolean {
        return this.recording !== null;
    }

    get recordable(): boolean {
        return this.options.video && this.draft.video === null && this.sending === null && canRecord();
    }

    get full(): boolean {
        return this.draft.captures.length >= LIMITS.captures;
    }

    /** The steps of the wizard for sending: every spot, the video, and sending last. */
    get steps(): string[] {
        return stepsOf(this.draft);
    }

    get currentStep(): string {
        const steps = this.steps;

        return this.step !== null && steps.includes(this.step) ? this.step : (steps[0] ?? SEND_STEP);
    }

    elapsed(): number {
        return this.recording?.elapsed() ?? 0;
    }

    numberOf(id: string): number {
        return this.draft.captures.findIndex((capture) => capture.id === id) + 1;
    }

    subscribe(listener: () => void): () => void {
        this.listeners.add(listener);

        return () => this.listeners.delete(listener);
    }

    private emit(): void {
        this.listeners.forEach((listener) => listener());
    }

    start(user: KnownUser): void {
        this.user = user;
        this.id = draftId(this.options.key, user.identifier);
        this.open = this.options.persist && sessionFlag.read(this.id);
        this.writes = this.hydrate(this.id);
        this.emit();
    }

    rename(user: KnownUser): void {
        this.user = user;
        this.emit();
    }

    stop(): void {
        this.recording?.stop();
        this.recording = null;
        this.flush();
        this.timers.forEach((timer) => window.clearTimeout(timer));
        this.timers.clear();
        window.clearInterval(this.ticker);
        window.clearTimeout(this.sentTimer);
        this.user = null;
        this.id = '';
        this.draft = emptyDraft();
        this.open = false;
        this.pointing = false;
        this.drawing = false;
        this.annotating = null;
        this.panel = false;
        this.step = null;
        this.active = null;
        this.hovered = null;
        this.confirming = false;
        this.sending = null;
        this.sent = false;
        this.failed = false;
        this.error = null;
        this.focus = null;
        this.toasts = [];
        this.tokens.clear();
        this.pending.clear();
        this.capturing.clear();
        this.live.clear();
    }

    openSession(): void {
        if (!this.user || this.sent) {
            return;
        }

        this.setOpen(true);
        this.pointing = !this.full && !this.isRecording;
        this.emit();
    }

    hide(): void {
        if (this.isRecording) {
            return;
        }

        this.flush();
        this.setOpen(false);
        this.pointing = false;
        this.panel = false;
        this.active = null;
        this.hovered = null;
        this.confirming = false;
        this.emit();
    }

    setPointing(on: boolean): void {
        if (on && this.full) {
            this.toast('error', format(this.messages.tooManySpots, { max: LIMITS.captures }));
            this.panel = true;
            this.emit();

            return;
        }

        this.pointing = on && !this.isRecording && this.sending === null;
        this.hovered = null;

        if (!this.pointing) {
            this.active = null;
        }

        this.emit();
    }

    /** Drawing on the page, to point at something in the video. Only while recording. */
    setDrawing(on: boolean): void {
        this.drawing = on && this.isRecording;
        this.emit();
    }

    setTool(tool: SketchTool): void {
        this.tool = tool;

        if (this.annotating !== null) {
            this.emit();

            return;
        }

        this.setDrawing(true);
    }

    /** Whether the screenshot of a spot can be drawn on: it is there, the spot is known and nothing is being sent. */
    canAnnotate(id: string): boolean {
        const capture = this.draft.captures.find((candidate) => candidate.id === id);

        return (
            capture !== undefined &&
            capture.screenshot !== null &&
            shotRegion(capture.focus) !== null &&
            !this.capturing.has(id) &&
            this.sending === null
        );
    }

    /** Drawing on the screenshot of a spot in the panel, or stopping. */
    setAnnotating(id: string | null): void {
        this.annotating = id !== null && this.canAnnotate(id) ? id : null;
        this.emit();
    }

    addMark(id: string, mark: Mark): void {
        this.changeMarks(id, (marks) => (marks.length >= MAX_MARKS ? marks : [...marks, mark]));
    }

    undoMark(id: string): void {
        this.changeMarks(id, (marks) => marks.slice(0, -1));
    }

    clearMarks(id: string): void {
        this.changeMarks(id, () => []);
    }

    hover(element: Element | null): void {
        this.hovered = element;
        this.emit();
    }

    pick(element: Element, extend: boolean): void {
        if (this.sending !== null) {
            return;
        }

        const owner = this.ownerOf(element);
        const active = this.active ? this.draft.captures.find((capture) => capture.id === this.active) : undefined;

        if (extend && active) {
            this.extend(active, element, owner === active.id);

            return;
        }

        if (owner) {
            this.active = owner;
            this.hovered = null;
            this.emit();

            return;
        }

        if (this.full) {
            this.setPointing(true);

            return;
        }

        this.add([describe(element)]);
    }

    wholePage(): void {
        if (this.full || this.sending !== null) {
            return;
        }

        const id = newId();
        const capture: Capture = {
            id,
            url: window.location.href,
            title: document.title,
            viewport: { width: window.innerWidth, height: window.innerHeight },
            elements: [],
            screenshot: null,
            thumb: null,
            note: '',
            kind: 'page',
            name: '',
            focus: viewFocus(),
            context: contextOf(this.options.context),
            marks: [],
        };

        this.change({ captures: [...this.draft.captures, capture] });
        this.live.set(id, []);
        this.announce(id);
        this.go(id);
        this.panel = true;
        this.shoot(id, []);
        this.emit();
    }

    openSpot(id: string): void {
        this.active = id;
        this.emit();
    }

    closeBubble(): void {
        if (this.active === null) {
            return;
        }

        this.flush();
        this.active = null;
        this.emit();
    }

    removeCapture(id: string): void {
        if (this.sending !== null) {
            return;
        }

        this.tokens.delete(id);
        this.pending.delete(id);
        this.capturing.delete(id);
        this.live.delete(id);

        if (this.active === id) {
            this.active = null;
        }

        const place = this.steps.indexOf(this.currentStep);
        const here = this.currentStep === id;

        this.change({ captures: this.draft.captures.filter((capture) => capture.id !== id) });
        this.stayAt(here, place);
        this.emit();
    }

    setNote(id: string, note: string): void {
        this.error = null;
        this.draft = {
            ...this.draft,
            captures: this.draft.captures.map((capture) => (capture.id === id ? { ...capture, note } : capture)),
        };
        this.saveSoon();
        this.emit();
    }

    setVideoNote(note: string): void {
        if (!this.draft.video) {
            return;
        }

        this.error = null;
        this.draft = { ...this.draft, video: { ...this.draft.video, note } };
        this.saveSoon();
        this.emit();
    }

    setDescription(description: string): void {
        this.error = null;
        this.draft = { ...this.draft, description };
        this.saveSoon();
        this.emit();
    }

    /** Opens the wizard for sending at a step, a spot by its id or the video, or else at the first step. */
    openPanel(step: string | null = null): void {
        this.flush();
        this.setOpen(true);
        this.panel = true;
        this.pointing = false;
        this.active = null;
        this.hovered = null;
        this.confirming = false;
        this.go(step !== null && this.steps.includes(step) ? step : (this.steps[0] ?? SEND_STEP));
        this.emit();
    }

    next(): void {
        const steps = this.steps;

        this.flush();
        this.go(steps[Math.min(steps.indexOf(this.currentStep) + 1, steps.length - 1)] ?? SEND_STEP);
        this.emit();
    }

    back(): void {
        const steps = this.steps;

        this.flush();
        this.go(steps[Math.max(steps.indexOf(this.currentStep) - 1, 0)] ?? SEND_STEP);
        this.emit();
    }

    goTo(step: string): void {
        if (!this.steps.includes(step)) {
            return;
        }

        this.flush();
        this.go(step);
        this.emit();
    }

    closePanel(): void {
        if (this.sent) {
            this.closeSent();

            return;
        }

        this.flush();
        this.panel = false;
        this.annotating = null;
        this.confirming = false;
        this.focus = null;
        this.emit();
    }

    focused(): void {
        this.focus = null;
    }

    discard(): void {
        if (this.sending !== null) {
            return;
        }

        if (!this.confirming && (this.draft.captures.length > 1 || this.draft.video !== null)) {
            this.confirming = true;
            this.emit();

            return;
        }

        this.wipe();
        this.hide();
    }

    keep(): void {
        this.confirming = false;
        this.emit();
    }

    /**
     * Escape closes from the inside out: the question whether to discard, then the panel, then the note beside a spot
     * (keeping what was written and going on pointing), then pointing itself, and the note first when that is where
     * the typing is. On the page it only counts while pointing or drawing, so the page keeps its own use of the key
     * otherwise.
     */
    escape(ours: boolean, inBubble: boolean): boolean {
        if (this.drawing) {
            this.setDrawing(false);

            return true;
        }

        if (this.annotating !== null && ours) {
            this.setAnnotating(null);

            return true;
        }

        if (!ours && !this.pointing && this.active === null) {
            return false;
        }

        if (this.confirming) {
            this.keep();

            return true;
        }

        if (inBubble && this.active !== null) {
            this.closeBubble();

            return true;
        }

        if (this.panel && ours) {
            this.closePanel();

            return true;
        }

        if (this.active !== null) {
            this.closeBubble();

            return true;
        }

        if (this.pointing) {
            this.setPointing(false);

            return true;
        }

        return false;
    }

    /** Sending without words: the remark on the whole, on the last step, is where to write them. */
    nudge(): void {
        this.panel = true;
        this.go(SEND_STEP);
        this.emit();
    }

    navigated(): void {
        this.active = null;
        this.hovered = null;
        this.live.clear();
        this.relocate();
        this.emit();
    }

    dismissToast(id: number): void {
        this.toasts = this.toasts.filter((toast) => toast.id !== id);
        this.emit();
    }

    closeSent(): void {
        window.clearTimeout(this.sentTimer);
        this.sent = false;
        this.panel = false;
        this.setOpen(false);
        this.emit();
    }

    readonly flush = (): void => {
        if (this.saveTimer === 0) {
            return;
        }

        window.clearTimeout(this.saveTimer);
        this.saveTimer = 0;
        this.persist();
    };

    async startRecording(): Promise<void> {
        if (!this.recordable || this.recording || this.starting) {
            return;
        }

        const id = this.id;
        const pieces: VideoChunk[] = [];

        this.starting = true;
        this.emit();

        try {
            this.recording = await record(LIMITS.videoSeconds, {
                onPiece: (piece) => {
                    const chunk = { seq: pieces.length, ...piece };

                    pieces.push(chunk);
                    void this.store.appendChunk(id, chunk).catch(quietly);
                },
                onStop: (reason) => void this.recorded(id, pieces, reason),
            });
        } catch (error) {
            this.starting = false;
            this.toast('error', wasTurnedDown(error) ? this.messages.recordDenied : this.messages.recordFailed);
            this.emit();

            return;
        }

        this.starting = false;

        if (this.id !== id || !this.user) {
            this.recording.stop();

            return;
        }

        this.flush();
        this.setOpen(true);
        this.pointing = false;
        this.drawing = false;
        this.panel = false;
        this.active = null;
        this.hovered = null;
        this.confirming = false;
        this.ticker = window.setInterval(() => this.emit(), TICK);
        this.emit();
    }

    stopRecording(): void {
        this.recording?.stop();
    }

    removeVideo(): void {
        if (this.sending !== null) {
            return;
        }

        const place = this.steps.indexOf(this.currentStep);
        const here = this.currentStep === VIDEO_STEP;

        this.change({ video: null });
        this.stayAt(here, place);
        this.emit();
    }

    async send(): Promise<void> {
        const user = this.user;
        const id = this.id;

        if (!user || this.sending !== null || !this.sendable) {
            return;
        }

        this.flush();
        this.sending = 0;
        this.confirming = false;
        this.error = null;
        this.failed = false;
        this.active = null;
        this.pointing = false;
        this.emit();

        await Promise.race([
            Promise.all(Array.from(this.pending.values())),
            new Promise<void>((resolve) => window.setTimeout(resolve, CAPTURE_TIMEOUT)),
        ]);

        if (this.id !== id) {
            this.sending = null;

            return;
        }

        this.annotating = null;

        const screenshots = await Promise.all(
            this.draft.captures.map((capture) =>
                capture.screenshot && capture.marks.length > 0
                    ? annotate(capture.screenshot, capture.marks, capture.focus, this.options.accent)
                    : Promise.resolve(capture.screenshot),
            ),
        );

        if (this.id !== id) {
            this.sending = null;

            return;
        }

        const payload: FeedbackPayload = {
            description: this.draft.description,
            url: window.location.href,
            title: document.title,
            user,
            captures: this.draft.captures.map(({ url, title, viewport, elements, note, context }, index) => ({
                url,
                title,
                viewport,
                elements,
                note,
                context,
                screenshot: screenshots[index] ?? null,
            })),
            video: this.draft.video
                ? {
                      blob: this.draft.video.blob,
                      type: this.draft.video.type,
                      duration: this.draft.video.duration,
                      note: this.draft.video.note,
                  }
                : null,
        };
        let result: FeedbackResult;

        try {
            result = await submit(this.options.endpoint, this.options.key, payload, {
                onProgress: (sent, total) => {
                    this.sending = total > 0 ? Math.min(1, sent / total) : 1;
                    this.emit();
                },
            });
        } catch (caught) {
            const error = caught instanceof FeedbackError ? caught : new FeedbackError('network');

            this.sending = null;

            if (this.id === id) {
                this.fail(error);
            }

            this.options.onError?.(error);

            return;
        }

        this.sending = null;

        if (this.id !== id) {
            void this.store.remove(id).catch(quietly);
            this.options.onSubmitted?.(result);

            return;
        }

        this.wipe();

        if (this.panel) {
            this.sent = true;
            this.sentTimer = window.setTimeout(() => this.closeSent(), SENT_TIME);
        } else {
            this.setOpen(false);
            this.toast('success', this.messages.sent);
        }

        this.announcement = this.messages.sent;
        this.emit();
        this.options.onSubmitted?.(result);
    }

    private fail(error: FeedbackError): void {
        const messages = this.messages;
        const field = Object.keys(error.errors)[0] ?? '';
        const spot = /^captures\.(\d+)\.note$/.exec(field);
        const capture = spot ? this.draft.captures[Number(spot[1])] : undefined;

        this.failed = true;

        if (error.kind !== 'validation') {
            this.step = SEND_STEP;
        } else if (capture) {
            this.go(capture.id);
        } else if (field === 'video.note' && this.draft.video) {
            this.go(VIDEO_STEP);
        } else {
            this.go(SEND_STEP);
        }

        this.error =
            error.kind === 'validation'
                ? (error.first() ?? messages.failed)
                : error.kind === 'forbidden'
                  ? messages.forbidden
                  : error.kind === 'not_found'
                    ? messages.unknown
                    : error.kind === 'rate_limited'
                      ? messages.throttled
                      : messages.failed;

        if (!this.panel) {
            this.toast('error', this.error);
        }

        this.emit();
    }

    /** Goes to a step of the wizard, with the focus in what can be written there. */
    private go(step: string): void {
        this.annotating = null;
        this.step = step;
        this.focus = step === SEND_STEP ? 'remark' : step;
    }

    /**
     * After the spot or the video the wizard was on is taken away, it goes to what now takes its place: the next step,
     * or the one before when it was the last.
     */
    private stayAt(here: boolean, place: number): void {
        if (!here) {
            return;
        }

        const steps = this.steps;
        const step = steps[Math.min(Math.max(place, 0), steps.length - 1)] ?? SEND_STEP;

        if (this.panel) {
            this.go(step);
        } else {
            this.step = step;
        }
    }

    private setOpen(open: boolean): void {
        this.open = open;

        if (this.id !== '' && this.options.persist) {
            sessionFlag.write(this.id, open);
        }
    }

    private ownerOf(element: Element): string | null {
        for (const [id, elements] of this.live) {
            if (elements.includes(element)) {
                return id;
            }
        }

        return null;
    }

    private add(picks: PointedElement[]): void {
        const first = picks[0];
        const id = newId();
        const elements = picks.map((pick) => pick.element);
        const named = elements[0] ? nameOf(elements[0]) : { kind: null, text: '' };
        const capture: Capture = {
            id,
            url: first?.url ?? window.location.href,
            title: first?.title ?? document.title,
            viewport: first?.viewport ?? { width: window.innerWidth, height: window.innerHeight },
            elements: picks.map(({ selector, label, text }) => ({ selector, label, text })),
            screenshot: null,
            thumb: null,
            note: '',
            kind: named.kind,
            name: named.text,
            focus: focusOf(elements),
            context: contextOf(this.options.context),
            marks: [],
        };

        this.live.set(id, elements);
        this.change({ captures: [...this.draft.captures, capture] });
        this.active = id;
        this.hovered = null;
        this.announce(id);
        this.shoot(id, elements);
        this.emit();
    }

    private extend(active: Capture, element: Element, owned: boolean): void {
        const current = this.live.get(active.id) ?? [];

        if (!owned && current.length >= LIMITS.elements) {
            this.toast('error', format(this.messages.tooManyElements, { max: LIMITS.elements }));
            this.emit();

            return;
        }

        const elements = owned ? current.filter((other) => other !== element) : [...current, element];

        if (elements.length === 0) {
            this.removeCapture(active.id);

            return;
        }

        const picks = elements.map(describe);
        const named = nameOf(elements[0] ?? element);

        this.live.set(active.id, elements);
        this.change({
            captures: this.draft.captures.map((capture) =>
                capture.id === active.id
                    ? {
                          ...capture,
                          elements: picks.map(({ selector, label, text }) => ({ selector, label, text })),
                          kind: named.kind,
                          name: named.text,
                          focus: focusOf(elements),
                      }
                    : capture,
            ),
        });
        this.hovered = null;
        this.shoot(active.id, elements);
        this.emit();
    }

    private changeMarks(id: string, change: (marks: Mark[]) => Mark[]): void {
        this.change({
            captures: this.draft.captures.map((capture) =>
                capture.id === id ? { ...capture, marks: change(capture.marks) } : capture,
            ),
        });
        this.emit();
    }

    private announce(id: string): void {
        this.announcement = format(this.messages.added, { number: this.numberOf(id) });
    }

    private shoot(id: string, elements: Element[]): void {
        if (!this.options.screenshot) {
            return;
        }

        const token = ++this.shots;

        this.tokens.set(id, token);
        this.capturing.add(id);
        this.change({
            captures: this.draft.captures.map((capture) =>
                capture.id === id ? { ...capture, screenshot: null, thumb: null, marks: [] } : capture,
            ),
        });

        const run = this.queue.then(async () => {
            if (this.tokens.get(id) !== token) {
                return null;
            }

            const screenshot = await screenshotOf(elements, this.host, this.options.accent);
            const focus = this.draft.captures.find((capture) => capture.id === id)?.focus ?? null;

            return screenshot ? { screenshot, thumb: await thumbnailOf(screenshot, focus) } : null;
        });

        this.queue = run.catch(quietly);
        this.pending.set(
            id,
            run
                .catch(() => null)
                .then((files) => {
                    if (this.tokens.get(id) !== token) {
                        return;
                    }

                    this.tokens.delete(id);
                    this.pending.delete(id);
                    this.capturing.delete(id);

                    if (files) {
                        this.change({
                            captures: this.draft.captures.map((capture) =>
                                capture.id === id ? { ...capture, ...files } : capture,
                            ),
                        });
                    }

                    this.emit();
                }),
        );
    }

    /** The spots made earlier on the page that is open now, found again by their selectors so they show where they are. */
    private relocate(): void {
        this.draft.captures
            .filter((capture) => capture.elements.length > 0 && !this.live.has(capture.id) && samePage(capture.url, window.location.href))
            .forEach((capture) => {
                const elements = capture.elements
                    .map(({ selector }) => {
                        try {
                            return document.querySelector(selector);
                        } catch {
                            return null;
                        }
                    })
                    .filter((element): element is Element => element !== null && !this.host.contains(element));

                if (elements.length === capture.elements.length) {
                    this.live.set(capture.id, elements);
                }
            });
    }

    private wipe(): void {
        window.clearTimeout(this.saveTimer);
        this.saveTimer = 0;
        this.tokens.clear();
        this.pending.clear();
        this.capturing.clear();
        this.live.clear();
        this.active = null;
        this.hovered = null;
        this.confirming = false;
        this.error = null;
        this.failed = false;
        this.step = null;
        this.draft = emptyDraft();
        this.persist();
    }

    private change(next: Partial<Draft>): void {
        this.draft = { ...this.draft, ...next };
        this.persist();
    }

    private toast(kind: Toast['kind'], text: string): void {
        if (!this.user) {
            return;
        }

        const id = ++this.toastIds;
        const timer = window.setTimeout(() => {
            this.timers.delete(timer);
            this.dismissToast(id);
        }, TOAST_TIME[kind]);

        this.timers.add(timer);
        this.toasts = [...this.toasts, { id, kind, text }];
    }

    /**
     * Brings back what this user left behind: the draft they were putting together and, when a page was taken away
     * from under a running recording, the pieces of it that had already been kept. Whatever they did in the moment it
     * took to read that is kept as well.
     */
    private async hydrate(id: string): Promise<void> {
        try {
            await writing.get(id);
            await this.store.prune();

            const stored = await this.store.load(id);
            const cut = await sealVideo(await this.store.chunks(id));

            if (this.id !== id || (!stored && !cut)) {
                return;
            }

            const local = this.draft;

            this.draft = {
                description: local.description || stored?.description || '',
                captures: [...(stored?.captures ?? []), ...local.captures].slice(0, LIMITS.captures),
                video: this.recording ? local.video : (cut ?? local.video ?? stored?.video ?? null),
                updatedAt: stored?.updatedAt ?? 0,
            };

            if (cut && !this.recording) {
                await this.store.save(id, this.draft);
                await this.store.clearChunks(id);
                this.toast('success', this.messages.recordCut);
            } else if (!isBlank(local)) {
                await this.store.save(id, this.draft);
            }

            this.relocate();
            this.emit();
        } catch {
            return;
        }
    }

    private persist(): void {
        const id = this.id;
        const draft = this.draft;

        if (id === '') {
            return;
        }

        this.writes = this.writes
            .then(() => {
                const latest = this.id === id ? this.draft : draft;

                return isBlank(latest) ? this.store.remove(id) : this.store.save(id, latest);
            })
            .catch(quietly);
        writing.set(id, this.writes);
    }

    private saveSoon(): void {
        window.clearTimeout(this.saveTimer);
        this.saveTimer = window.setTimeout(() => {
            this.saveTimer = 0;
            this.persist();
        }, SAVE_DELAY);
    }

    private async recorded(id: string, pieces: VideoChunk[], reason: StopReason): Promise<void> {
        window.clearInterval(this.ticker);
        this.recording = null;
        this.drawing = false;

        if (this.id !== id || !this.user) {
            return;
        }

        const video = await sealVideo(pieces).catch(() => null);

        if (this.id !== id || !this.user) {
            return;
        }

        if (video) {
            this.change({ video });
        } else if (reason === 'failed') {
            this.toast('error', this.messages.recordFailed);
        }

        this.writes = this.writes.then(() => this.store.clearChunks(id)).catch(quietly);
        this.panel = true;

        if (video) {
            this.go(VIDEO_STEP);
        }

        this.emit();
    }
}
