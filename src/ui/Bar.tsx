import type { Controller } from '../controller.js';
import { formatDuration } from '../draft.js';
import { format, type Messages } from '../messages.js';
import { LIMITS } from '../payload.js';
import { spotName, type NameWords } from '../names.js';
import type { SketchTool } from '../sketch.js';
import { Icon } from './icons.js';
import type { Previews } from './previews.js';
import { Shot } from './Shot.js';

export const percentOf = (fraction: number): number => Math.min(99, Math.floor(fraction * 100));

/**
 * The bar at the bottom for as long as a session is open: pointing on and off, recording, what was collected so far
 * as numbered pictures, and the way to review and send it. While recording it is the time, drawing on the page with
 * its tools, and the stop.
 */
export function Bar({ c, m, words, previews }: { c: Controller; m: Messages; words: NameWords; previews: Previews }) {
    const sending = c.sending !== null;
    const minutes = Math.round(LIMITS.videoSeconds / 60);

    if (c.isRecording) {
        const tools: { tool: SketchTool; label: string }[] = [
            { tool: 'pen', label: m.pen },
            { tool: 'arrow', label: m.arrow },
            { tool: 'box', label: m.box },
        ];

        return (
            <div class="bar-dock">
                {c.drawing ? (
                    <p class="bar-hint">
                        {m.drawHint} <span>{m.drawStop}</span>
                    </p>
                ) : null}
                <div class="bar" role="toolbar" aria-label={m.bar}>
                    <span class="rec" role="status" aria-label={m.recording}>
                        <span class="rec-dot" />
                        <span class="rec-time">
                            {formatDuration(c.elapsed())} <span>/ {formatDuration(LIMITS.videoSeconds)}</span>
                        </span>
                    </span>
                    <button
                        type="button"
                        class="tool"
                        aria-pressed={c.drawing}
                        onClick={() => c.setDrawing(!c.drawing)}
                    >
                        <Icon name="draw" />
                        <span class="tool-label">{m.draw}</span>
                    </button>
                    {c.drawing ? (
                        <span class="tool-group">
                            {tools.map(({ tool, label }) => (
                                <button
                                    key={tool}
                                    type="button"
                                    class="icon-btn tool-icon"
                                    aria-label={label}
                                    title={label}
                                    aria-pressed={c.tool === tool}
                                    onClick={() => c.setTool(tool)}
                                >
                                    <Icon name={tool} />
                                </button>
                            ))}
                        </span>
                    ) : null}
                    <span class="bar-split" />
                    <button type="button" class="tool" onClick={() => c.stopRecording()}>
                        <Icon name="stop" />
                        <span class="tool-label">{m.stop}</span>
                    </button>
                </div>
            </div>
        );
    }

    const collected = c.draft.captures.length > 0 || c.draft.video !== null;

    return (
        <div class={`bar-dock${c.panel ? ' beside' : ''}`}>
            {c.pointing && c.active === null && !c.panel ? (
                <p class="bar-hint">
                    {m.pointHint} <span>{m.pointStop}</span>
                </p>
            ) : null}
            <div class="bar" role="toolbar" aria-label={m.bar}>
                <button
                    type="button"
                    class="tool"
                    aria-pressed={c.pointing}
                    disabled={sending}
                    onClick={() => c.setPointing(!c.pointing)}
                >
                    <Icon name="point" />
                    <span class="tool-label">{m.point}</span>
                </button>
                {c.recordable || c.starting ? (
                    <button
                        type="button"
                        class="tool tool-record"
                        title={format(m.recordTitle, { minutes })}
                        disabled={c.starting}
                        onClick={() => void c.startRecording()}
                    >
                        <Icon name="record" />
                        <span class="tool-label">{m.record}</span>
                    </button>
                ) : null}
                {collected ? (
                    <>
                        <span class="bar-split" />
                        <div class="tray">
                            {c.draft.captures.map((capture, index) => (
                                <button
                                    key={capture.id}
                                    type="button"
                                    class="thumb"
                                    title={spotName(capture, words)}
                                    aria-label={format(m.openSpot, { number: index + 1 })}
                                    onClick={() => c.openPanel(capture.id)}
                                >
                                    <Shot
                                        capture={capture}
                                        previews={previews}
                                        busy={c.capturing.has(capture.id)}
                                        className="thumb-image"
                                    />
                                    <span class="pin pin-small" aria-hidden="true">
                                        {index + 1}
                                    </span>
                                </button>
                            ))}
                            {c.draft.video ? (
                                <button
                                    type="button"
                                    class="thumb thumb-video"
                                    aria-label={m.openVideo}
                                    onClick={() => c.openPanel('video')}
                                >
                                    <Icon name="video" />
                                    {formatDuration(c.draft.video.duration)}
                                </button>
                            ) : null}
                        </div>
                    </>
                ) : null}
                <span class="bar-split" />
                <button
                    type="button"
                    class="btn btn-primary bar-send"
                    data-return="panel"
                    disabled={!collected}
                    onClick={() => c.openPanel()}
                >
                    {sending ? format(m.sending, { percent: percentOf(c.sending ?? 0) }) : m.review}
                    {collected && !sending ? <span class="count">{c.count}</span> : null}
                </button>
                <button
                    type="button"
                    class="icon-btn"
                    aria-label={m.hide}
                    title={m.hideTitle}
                    onClick={() => c.hide()}
                >
                    <Icon name="minus" />
                </button>
                {sending ? <span class="bar-progress" style={{ width: `${percentOf(c.sending ?? 0)}%` }} /> : null}
            </div>
        </div>
    );
}
