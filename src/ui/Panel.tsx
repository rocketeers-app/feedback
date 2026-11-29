import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Controller } from '../controller.js';
import { formatDuration, pathOf } from '../draft.js';
import { format, type Messages } from '../messages.js';
import { LIMITS } from '../payload.js';
import { spotName, type NameWords } from '../names.js';
import { percentOf } from './Bar.js';
import { Icon } from './icons.js';
import type { Previews } from './previews.js';
import { Shot } from './Shot.js';

/**
 * The side panel to review and send: every spot in order with its picture and what was said about it, the screen
 * recording, a remark on the whole, and sending with how far it has come. After sending it says thanks.
 */
export function Panel({ c, m, words, previews }: { c: Controller; m: Messages; words: NameWords; previews: Previews }) {
    const node = useRef<HTMLDivElement>(null);
    const sending = c.sending !== null;
    const minutes = Math.round(LIMITS.videoSeconds / 60);
    const empty = c.count === 0;

    useLayoutEffect(() => {
        const panel = node.current;
        const wanted = c.focus;

        if (!panel) {
            return;
        }

        if (wanted !== null) {
            const target = panel.querySelector<HTMLElement>(`[data-focus="${wanted}"]`);

            c.focused();
            target?.focus({ preventScroll: true });
            target?.scrollIntoView?.({ block: 'nearest' });

            return;
        }

        const root = panel.getRootNode();
        const active = root instanceof ShadowRoot ? root.activeElement : null;

        if (!active || !panel.contains(active)) {
            panel.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
        }
    }, [c.focus, c.sent]);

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

    return (
        <div ref={node} class="panel" role="dialog" aria-labelledby="feedback-title">
            <header class="panel-head">
                <div>
                    <h2 class="panel-title" id="feedback-title">
                        {m.title}
                    </h2>
                    {c.user ? (
                        <p class="panel-from" title={c.user.identifier}>
                            {format(m.from, { name: c.user.label ?? c.user.identifier })}
                        </p>
                    ) : null}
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
                    <div class="empty">
                        <p class="empty-title">{m.empty}</p>
                        <p class="empty-text">{m.emptyHint}</p>
                    </div>
                ) : (
                    <ol class="spots">
                        {c.draft.captures.map((capture, index) => {
                            const number = index + 1;
                            const name = spotName(capture, words);

                            return (
                                <li key={capture.id} class="spot">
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
                                        className="spot-shot"
                                        empty={m.noScreenshot}
                                    />
                                    <textarea
                                        class="field"
                                        rows={2}
                                        value={capture.note}
                                        placeholder={m.note}
                                        aria-label={format(m.noteLabel, { number })}
                                        data-focus={capture.id}
                                        data-note={capture.id}
                                        readOnly={sending}
                                        onInput={(event) => c.setNote(capture.id, event.currentTarget.value)}
                                    />
                                </li>
                            );
                        })}
                        {c.draft.video ? (
                            <li class="spot spot-video" data-focus="video" tabIndex={-1}>
                                <span class="video-tile" aria-hidden="true">
                                    <Icon name="play" />
                                </span>
                                <div class="spot-title">
                                    <p class="spot-name">{m.video}</p>
                                    <p class="spot-page">{formatDuration(c.draft.video.duration)}</p>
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
                            </li>
                        ) : null}
                    </ol>
                )}
                {sending ? null : (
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
                )}
                {empty ? null : (
                    <div class="remark">
                        <label class="remark-label" for="feedback-remark">
                            {m.remark} <span>({m.optional})</span>
                        </label>
                        <textarea
                            id="feedback-remark"
                            class="field"
                            rows={2}
                            value={c.draft.description}
                            placeholder={m.remarkPlaceholder}
                            data-focus="remark"
                            readOnly={sending}
                            onInput={(event) => c.setDescription(event.currentTarget.value)}
                        />
                    </div>
                )}
            </div>
            {empty ? null : <Footer c={c} m={m} />}
        </div>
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
            </div>
        </footer>
    );
}
