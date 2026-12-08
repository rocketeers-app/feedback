import { useEffect, useRef, useState } from 'preact/hooks';
import type { Controller } from '../controller.js';
import { markUnit, shotRegion } from '../crop.js';
import type { Capture } from '../draft.js';
import { MARK_HALO, MARK_WIDTH, markPath, type Mark } from '../marks.js';
import type { Messages } from '../messages.js';
import type { Point, SketchTool } from '../sketch.js';
import { Icon } from './icons.js';
import type { Previews } from './previews.js';
import { Shot } from './Shot.js';

const STEP = 1.5;

/**
 * The picture of a spot in the wizard, with what was drawn on it, and the pen, the arrow and the box to draw more.
 * The picture is the part of the page around the spot, shown whole, and the marks are kept in pixels of the page, so
 * they land where they were drawn when they are burnt into the screenshot. A press starts on the window, since the
 * host keeps it from reaching the widget, and the stroke follows the pointer until it is let go.
 */
export function AnnotatedShot({
    c,
    m,
    capture,
    previews,
    label,
}: {
    c: Controller;
    m: Messages;
    capture: Capture;
    previews: Previews;
    label: string;
}) {
    const svg = useRef<SVGSVGElement>(null);
    const stroke = useRef<{ mark: Mark; pointer: number } | null>(null);
    const [, redraw] = useState(0);
    const region = shotRegion(capture.focus);
    const thumb = previews.url(`${capture.id}:thumb`, capture.thumb);
    const busy = c.capturing.has(capture.id);
    const drawing = c.annotating === capture.id;
    const unit = region ? markUnit(region) : 1;

    useEffect(() => {
        if (!drawing) {
            return;
        }

        const pointAt = (event: PointerEvent): Point | null => {
            const matrix = svg.current?.getScreenCTM();

            if (!matrix) {
                return null;
            }

            const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());

            return [point.x, point.y];
        };

        const down = (event: PointerEvent): void => {
            if (!svg.current || !event.composedPath().includes(svg.current) || event.button !== 0 || stroke.current) {
                return;
            }

            const point = pointAt(event);

            if (!point) {
                return;
            }

            event.preventDefault();
            stroke.current = {
                mark: { tool: c.tool, points: c.tool === 'pen' ? [point] : [point, point] },
                pointer: event.pointerId,
            };
            redraw((count) => count + 1);
        };

        const move = (event: PointerEvent): void => {
            const current = stroke.current;
            const point = current && event.pointerId === current.pointer ? pointAt(event) : null;

            if (!current || !point) {
                return;
            }

            const { mark } = current;

            if (mark.tool === 'pen') {
                const last = mark.points[mark.points.length - 1];

                if (last && Math.hypot(point[0] - last[0], point[1] - last[1]) < STEP * unit) {
                    return;
                }

                mark.points.push(point);
            } else {
                mark.points[1] = point;
            }

            redraw((count) => count + 1);
        };

        const up = (event: PointerEvent): void => {
            const current = stroke.current;

            if (!current || event.pointerId !== current.pointer) {
                return;
            }

            stroke.current = null;

            if (isMeaningful(current.mark, unit)) {
                c.addMark(capture.id, current.mark);
            } else {
                redraw((count) => count + 1);
            }
        };

        window.addEventListener('pointerdown', down, true);
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);

        return () => {
            stroke.current = null;
            window.removeEventListener('pointerdown', down, true);
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
        };
    }, [drawing, c, capture.id, unit]);

    if (!region || !thumb) {
        return (
            <Shot
                capture={capture}
                previews={previews}
                busy={busy}
                className="spot-shot step-shot"
                empty={m.noScreenshot}
            />
        );
    }

    const marks = stroke.current ? [...capture.marks, stroke.current.mark] : capture.marks;
    const tools: { tool: SketchTool; label: string }[] = [
        { tool: 'pen', label: m.pen },
        { tool: 'arrow', label: m.arrow },
        { tool: 'box', label: m.box },
    ];

    return (
        <div class="annotate">
            <svg
                ref={svg}
                class="annotate-shot"
                data-on={drawing ? 'true' : 'false'}
                viewBox={`${region.x} ${region.y} ${region.width} ${region.height}`}
                preserveAspectRatio="xMidYMid meet"
                style={{ aspectRatio: `${region.width} / ${region.height}` }}
                role="img"
                aria-label={label}
            >
                <image
                    href={thumb}
                    x={region.x}
                    y={region.y}
                    width={region.width}
                    height={region.height}
                    preserveAspectRatio="none"
                />
                {marks.map((mark, index) => {
                    const path = markPath(mark, unit);

                    return (
                        <g key={index}>
                            <path class="mark-halo" d={path} stroke-width={MARK_WIDTH + MARK_HALO * 2} />
                            <path class="mark-line" d={path} stroke-width={MARK_WIDTH} />
                        </g>
                    );
                })}
            </svg>
            {busy ? <span class="thumb-busy" /> : null}
            <div class="annotate-tools" role="toolbar" aria-label={m.annotate}>
                {drawing ? (
                    <>
                        <span class="tool-group">
                            {tools.map(({ tool, label: name }) => (
                                <button
                                    key={tool}
                                    type="button"
                                    class="icon-btn tool-icon"
                                    aria-label={name}
                                    title={name}
                                    aria-pressed={c.tool === tool}
                                    onClick={() => c.setTool(tool)}
                                >
                                    <Icon name={tool} />
                                </button>
                            ))}
                        </span>
                        <span class="bar-split" />
                        <button
                            type="button"
                            class="icon-btn"
                            aria-label={m.undo}
                            title={m.undo}
                            disabled={capture.marks.length === 0}
                            onClick={() => c.undoMark(capture.id)}
                        >
                            <Icon name="undo" />
                        </button>
                        <button
                            type="button"
                            class="icon-btn"
                            aria-label={m.clearDrawing}
                            title={m.clearDrawing}
                            disabled={capture.marks.length === 0}
                            onClick={() => c.clearMarks(capture.id)}
                        >
                            <Icon name="trash" />
                        </button>
                        <button type="button" class="btn btn-primary annotate-done" onClick={() => c.setAnnotating(null)}>
                            {m.done}
                        </button>
                    </>
                ) : (
                    <button
                        type="button"
                        class="tool"
                        disabled={!c.canAnnotate(capture.id)}
                        onClick={() => c.setAnnotating(capture.id)}
                    >
                        <Icon name="draw" />
                        {m.annotate}
                    </button>
                )}
            </div>
        </div>
    );
}

const isMeaningful = (mark: Mark, unit: number): boolean => {
    const [first, second] = mark.points;

    if (mark.tool === 'pen' || !first || !second) {
        return first !== undefined;
    }

    return Math.hypot(second[0] - first[0], second[1] - first[1]) >= 3 * unit;
};
