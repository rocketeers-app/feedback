import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Controller } from '../controller.js';
import { formatDuration, pathOf, SEND_STEP, VIDEO_STEP, type Capture, type DraftVideo } from '../draft.js';
import { format, type Messages } from '../messages.js';
import { LIMITS } from '../payload.js';
import { spotName, type NameWords } from '../names.js';
import { percentOf } from './Bar.js';
import { Icon } from './icons.js';
import type { Previews } from './previews.js';
import { Shot } from './Shot.js';

interface StepProps {
    c: Controller;
    m: Messages;
    words: NameWords;
    previews: Previews;
}

/**
 * The wizard to send with, in the side panel: a step for every spot in order with its picture and what was said about
 * it, a step for the screen recording with a player and what was said about that, and a last step with all of it at a
 * glance, a remark on the whole and sending with how far it has come. After sending it says thanks.
 */
export function Panel({ c, m, words, previews }: StepProps) {
    const node = useRef<HTMLDivElement>(null);
    const empty = c.count === 0;
    const steps = c.steps;
    const step = c.currentStep;
    const index = Math.max(0, steps.indexOf(step));

    useLayoutEffect(() => {
        const panel = node.current;
        const wanted = c.focus;

        if (!panel || wanted === null) {
            return;
        }

        const target = panel.querySelector<HTMLElement>(`[data-focus="${wanted}"]`);

        c.focused();
        target?.focus({ preventScroll: true });
        target?.scrollIntoView?.({ block: 'nearest' });
    });

    useLayoutEffect(() => {
        const panel = node.current;
        const root = panel?.getRootNode();
        const active = root instanceof ShadowRoot ? root.activeElement : null;

        if (panel && (!active || !panel.contains(active))) {
            panel.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
        }
    }, [c.sent, step, c.count === 0]);

    useLayoutEffect(() => {
        const root = node.current?.getRootNode();

        return () => {
            if (root instanceof ShadowRoot) {
                root.querySelector<HTMLElement>('[data-return="panel"]')?.focus({ preventScroll: true });
            }
        };
    }, []);

    if (c.sent) {
        return (
            <div ref={node} class="panel panel-sent" role="dialog" aria-label={m.title}>
                <div class="sent">
                    <span class="pin pin-large" aria-hidden="true">
                        <Icon name="check" />
                    </span>
                    <h2 class="sent-title">{m.sent}</h2>
                    <p class="sent-text">{m.sentBody}</p>
                    <button type="button" class="btn btn-line" data-first="" onClick={() => c.closeSent()}>
                        {m.close}
                    </button>
                </div>
            </div>
        );
    }

    const capture = c.draft.captures.find((candidate) => candidate.id === step) ?? null;
    const video = step === VIDEO_STEP ? c.draft.video : null;

    return (
        <div ref={node} class="panel" role="dialog" aria-labelledby="feedback-title">
            <header class="panel-head">
                <div class="panel-heading">
                    <h2 class="panel-title" id="feedback-title">
                        {m.title}
                    </h2>
                    {c.user ? (
                        <p class="panel-from" title={c.user.identifier}>
                            {format(m.from, { name: c.user.label ?? c.user.identifier })}
                        </p>
                    ) : null}
                    {empty ? null : (
                        <div class="wizard-steps">
                            <p class="wizard-count" aria-live="polite">
                                {format(m.stepOf, { number: index + 1, total: steps.length })}
                            </p>
                            <ol class="wizard-dots" aria-hidden="true">
                                {steps.map((candidate, position) => (
                                    <li
                                        key={candidate}
                                        class={`wizard-dot${position === index ? ' is-current' : ''}${position < index ? ' is-done' : ''}`}
                                    />
                                ))}
                            </ol>
                        </div>
                    )}
                </div>
                <button
                    type="button"
                    class="icon-btn"
                    aria-label={m.closePanel}
                    data-first=""
                    onClick={() => c.closePanel()}
                >
                    <Icon name="close" />
                </button>
            </header>
            <div class="panel-body">
                {empty ? (
                    <>
                        <div class="empty">
                            <p class="empty-title">{m.empty}</p>
                            <p class="empty-text">{m.emptyHint}</p>
                        </div>
                        <More c={c} m={m} />
                    </>
                ) : capture ? (
                    <SpotStep key={capture.id} c={c} m={m} words={words} previews={previews} capture={capture} />
                ) : video ? (
                    <VideoStep key={VIDEO_STEP} c={c} m={m} previews={previews} video={video} />
                ) : (
                    <SendStep key={SEND_STEP} c={c} m={m} words={words} previews={previews} />
                )}
            </div>
            {empty ? null : step === SEND_STEP ? <Footer c={c} m={m} /> : <StepFooter c={c} m={m} first={index === 0} />}
        </div>
    );
}

function SpotStep({ c, m, words, previews, capture }: StepProps & { capture: Capture }) {
    const number = c.numberOf(capture.id);
    const name = spotName(capture, words);
    const sending = c.sending !== null;

    return (
        <section class="step" aria-label={name}>
            <div class="spot-head">
                <span class="pin" aria-hidden="true">
                    {number}
                </span>
                <div class="spot-title">
                    <p class="spot-name" title={name}>
                        {name}
                    </p>
                    <p class="spot-page" title={capture.url}>
                        {capture.title || pathOf(capture.url)}
                    </p>
                </div>
                <button
                    type="button"
                    class="icon-btn"
                    aria-label={format(m.removeSpot, { number })}
                    disabled={sending}
                    onClick={() => c.removeCapture(capture.id)}
                >
                    <Icon name="trash" />
                </button>
            </div>
            <Shot
                capture={capture}
                previews={previews}
                busy={c.capturing.has(capture.id)}
                className="spot-shot step-shot"
                empty={m.noScreenshot}
            />
            <textarea
                class="field"
                rows={4}
                value={capture.note}
                placeholder={m.note}
                aria-label={format(m.noteLabel, { number })}
                data-focus={capture.id}
                data-note={capture.id}
                readOnly={sending}
                onInput={(event) => c.setNote(capture.id, event.currentTarget.value)}
            />
        </section>
    );
}

function VideoStep({ c, m, previews, video }: Omit<StepProps, 'words'> & { video: DraftVideo }) {
    const sending = c.sending !== null;
    const url = previews.url(VIDEO_STEP, video.blob);

    return (
        <section class="step" aria-label={m.video}>
            <div class="spot-head">
                <span class="video-tile video-tile-small" aria-hidden="true">
                    <Icon name="play" />
                </span>
                <div class="spot-title">
                    <p class="spot-name">{m.video}</p>
                    <p class="spot-page">{formatDuration(video.duration)}</p>
                </div>
                <button
                    type="button"
                    class="icon-btn"
                    aria-label={m.removeVideo}
                    disabled={sending}
                    onClick={() => c.removeVideo()}
                >
                    <Icon name="trash" />
                </button>
            </div>
            {url ? (
                <video class="step-video" src={url} controls preload="metadata" playsInline aria-label={m.video} />
            ) : (
                <span class="step-video step-video-empty" aria-hidden="true">
                    <Icon name="play" />
                </span>
            )}
            <textarea
                class="field"
                rows={4}
                value={video.note}
                placeholder={m.videoNote}
                aria-label={m.videoNoteLabel}
                data-focus={VIDEO_STEP}
                data-note={VIDEO_STEP}
                readOnly={sending}
                onInput={(event) => c.setVideoNote(event.currentTarget.value)}
            />
        </section>
    );
}

function SendStep({ c, m, words, previews }: StepProps) {
    const sending = c.sending !== null;
    const video = c.draft.video;

    return (
        <section class="step" aria-label={m.overview}>
            <h3 class="step-title">{m.overview}</h3>
            <ol class="overview">
                {c.draft.captures.map((capture, index) => {
                    const name = spotName(capture, words);

                    return (
                        <li key={capture.id}>
                            <Row
                                id={`feedback-said-${capture.id}`}
                                label={format(m.goToStep, { name })}
                                name={name}
                                note={capture.note}
                                m={m}
                                disabled={sending}
                                onClick={() => c.goTo(capture.id)}
                            >
                                <Shot
                                    capture={capture}
                                    previews={previews}
                                    busy={c.capturing.has(capture.id)}
                                    className="overview-shot"
                                />
                                <span class="pin pin-small" aria-hidden="true">
                                    {index + 1}
                                </span>
                            </Row>
                        </li>
                    );
                })}
                {video ? (
                    <li>
                        <Row
                            id="feedback-said-video"
                            label={format(m.goToStep, { name: m.video })}
                            name={m.video}
                            note={video.note}
                            m={m}
                            disabled={sending}
                            onClick={() => c.goTo(VIDEO_STEP)}
                        >
                            <span class="overview-shot overview-video">
                                <Icon name="play" />
                                {formatDuration(video.duration)}
                            </span>
                        </Row>
                    </li>
                ) : null}
            </ol>
            {sending ? null : <More c={c} m={m} />}
            <div class="remark">
                <label class="remark-label" for="feedback-remark">
                    {m.remark} <span>({m.optional})</span>
                </label>
                <textarea
                    id="feedback-remark"
                    class="field"
                    rows={3}
                    value={c.draft.description}
                    placeholder={m.remarkPlaceholder}
                    data-focus="remark"
                    readOnly={sending}
                    onInput={(event) => c.setDescription(event.currentTarget.value)}
                />
            </div>
        </section>
    );
}

/** One thing in the overview, with the start of what was said about it, to go back to its step. */
function Row({
    id,
    label,
    name,
    note,
    m,
    disabled,
    onClick,
    children,
}: {
    id: string;
    label: string;
    name: string;
    note: string;
    m: Messages;
    disabled: boolean;
    onClick: () => void;
    children: ComponentChildren;
}) {
    const said = note.trim();

    return (
        <button
            type="button"
            class="overview-row"
            aria-label={label}
            aria-describedby={id}
            disabled={disabled}
            onClick={onClick}
        >
            <span class="overview-media">{children}</span>
            <span class="overview-text">
                <span class="overview-name">{name}</span>
                <span id={id} class={`overview-note${said === '' ? ' is-empty' : ''}`}>
                    {said === '' ? m.noNote : said}
                </span>
            </span>
            <Icon name="forward" />
        </button>
    );
}

/** What else can be added from the last step: another spot, the whole page, or a recording. */
function More({ c, m }: { c: Controller; m: Messages }) {
    const minutes = Math.round(LIMITS.videoSeconds / 60);

    return (
        <div class="more">
            {c.full ? null : (
                <button type="button" class="btn btn-quiet" onClick={() => c.setPointing(true)}>
                    <Icon name="point" />
                    {m.pointMore}
                </button>
            )}
            {c.full ? null : (
                <button type="button" class="btn btn-quiet" onClick={() => c.wholePage()}>
                    <Icon name="page" />
                    {m.wholePage}
                </button>
            )}
            {c.recordable ? (
                <button type="button" class="btn btn-quiet" onClick={() => void c.startRecording()}>
                    <Icon name="record" />
                    {format(m.recordLong, { minutes })}
                </button>
            ) : null}
        </div>
    );
}

/** Back and Next on the step of a spot or the video, with what went wrong when sending sent the user back here. */
function StepFooter({ c, m, first }: { c: Controller; m: Messages; first: boolean }) {
    return (
        <footer class="panel-foot">
            {c.error && c.sending === null ? (
                <p class="panel-error" role="alert">
                    {c.error}
                </p>
            ) : null}
            <div class="panel-actions">
                {first ? (
                    <span />
                ) : (
                    <button type="button" class="btn btn-quiet" onClick={() => c.back()}>
                        <Icon name="back" />
                        {m.back}
                    </button>
                )}
                <button type="button" class="btn btn-primary" onClick={() => c.next()}>
                    {m.next}
                    <Icon name="forward" />
                </button>
            </div>
        </footer>
    );
}

function Footer({ c, m }: { c: Controller; m: Messages }) {
    const sending = c.sending !== null;

    if (c.confirming) {
        return (
            <div class="panel-foot" role="alertdialog" aria-label={m.discardConfirm}>
                <p class="confirm-text">{m.discardConfirm}</p>
                <div class="confirm-actions">
                    <button type="button" class="btn btn-quiet" onClick={() => c.keep()}>
                        {m.keep}
                    </button>
                    <button type="button" class="btn btn-danger" onClick={() => c.discard()}>
                        {m.discard}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <footer class="panel-foot">
            {sending ? (
                <div class="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentOf(c.sending ?? 0)}>
                    <span style={{ width: `${percentOf(c.sending ?? 0)}%` }} />
                </div>
            ) : null}
            {c.error && !sending ? (
                <p class="panel-error" role="alert">
                    {c.error}
                </p>
            ) : null}
            {!c.sendable && !sending ? (
                <p class="panel-note" id="feedback-needs-text">
                    {m.needsText}
                </p>
            ) : null}
            <div class="panel-actions">
                <button type="button" class="btn btn-quiet" disabled={sending} onClick={() => c.discard()}>
                    {m.discardAll}
                </button>
                <span class="panel-actions-end">
                    {c.steps.length > 1 ? (
                        <button type="button" class="btn btn-quiet" disabled={sending} onClick={() => c.back()}>
                            <Icon name="back" />
                            {m.back}
                        </button>
                    ) : null}
                    <button
                        type="button"
                        class="btn btn-primary"
                        aria-disabled={!c.sendable || sending}
                        aria-busy={sending}
                        aria-describedby={c.sendable || sending ? undefined : 'feedback-needs-text'}
                        onClick={() => (sending ? undefined : c.sendable ? void c.send() : c.nudge())}
                    >
                        {sending
                            ? format(m.sending, { percent: percentOf(c.sending ?? 0) })
                            : c.failed
                              ? m.retry
                              : m.send}
                    </button>
                </span>
            </div>
        </footer>
    );
}
