import { arrowHead, type Point, type SketchTool } from './sketch.js';

/** A line drawn on the screenshot of a spot: a pen stroke, an arrow or a box, in pixels of the page. */
export interface Mark {
    tool: SketchTool;
    points: Point[];
}

export const MAX_MARKS = 40;

const MAX_POINTS = 1_000;

/** How wide a line is and the white halo around it, in pixels of the picture it is shown in. */
export const MARK_WIDTH = 4;
export const MARK_HALO = 3;
export const HALO_COLOUR = 'rgb(255 255 255 / 0.85)';

const TOOLS: readonly SketchTool[] = ['pen', 'arrow', 'box'];

const round = (value: number): number => Math.round(value * 10) / 10;

const at = (point: Point): string => `${round(point[0])} ${round(point[1])}`;

const isPoint = (value: unknown): value is Point =>
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((number) => typeof number === 'number' && Number.isFinite(number));

/** The marks of a spot as they were kept, leaving out anything that is not one. */
export function marksOf(value: unknown): Mark[] {
    if (!Array.isArray(value)) {
        return [];
    }

    return value
        .flatMap((mark): Mark[] => {
            const candidate = mark as Partial<Mark> | null;
            const points = Array.isArray(candidate?.points) ? candidate.points.filter(isPoint).slice(0, MAX_POINTS) : [];

            return candidate && TOOLS.includes(candidate.tool as SketchTool) && points.length > 0
                ? [{ tool: candidate.tool as SketchTool, points: points.map(([x, y]) => [x, y] as const) }]
                : [];
        })
        .slice(0, MAX_MARKS);
}

/**
 * A mark as an SVG path, so the panel can draw it over the picture and the screenshot can have it burnt in with the
 * same shape. `unit` is how many pixels of the page one pixel of the picture covers, which keeps the head of an arrow
 * and the corners of a box the same size on screen however far the picture is zoomed.
 */
export function markPath(mark: Mark, unit: number): string {
    const [first, second] = mark.points;

    if (!first) {
        return '';
    }

    if (mark.tool === 'pen') {
        return penPath(mark.points);
    }

    if (!second) {
        return `M ${at(first)} L ${at(first)}`;
    }

    return mark.tool === 'arrow' ? arrowPath(first, second, unit) : boxPath(first, second, unit);
}

function penPath(points: Point[]): string {
    const [first] = points;

    if (!first) {
        return '';
    }

    if (points.length === 1) {
        return `M ${at(first)} L ${round(first[0] + 0.01)} ${round(first[1])}`;
    }

    const parts = [`M ${at(first)}`];

    for (let index = 1; index < points.length - 1; index++) {
        const point = points[index] as Point;
        const next = points[index + 1] as Point;

        parts.push(`Q ${at(point)} ${at([(point[0] + next[0]) / 2, (point[1] + next[1]) / 2])}`);
    }

    parts.push(`L ${at(points[points.length - 1] as Point)}`);

    return parts.join(' ');
}

function arrowPath(from: Point, to: Point, unit: number): string {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const line = `M ${at(from)} L ${at(to)}`;

    if (length < 4 * unit) {
        return line;
    }

    const [left, right] = arrowHead(from, to, Math.min(20 * unit, Math.max(10 * unit, length / 3)));

    return `${line} M ${at(left)} L ${at(to)} L ${at(right)}`;
}

function boxPath(from: Point, to: Point, unit: number): string {
    const x = Math.min(from[0], to[0]);
    const y = Math.min(from[1], to[1]);
    const width = Math.abs(to[0] - from[0]);
    const height = Math.abs(to[1] - from[1]);
    const r = Math.min(8 * unit, width / 2, height / 2);

    return [
        `M ${at([x + r, y])}`,
        `L ${at([x + width - r, y])}`,
        `Q ${at([x + width, y])} ${at([x + width, y + r])}`,
        `L ${at([x + width, y + height - r])}`,
        `Q ${at([x + width, y + height])} ${at([x + width - r, y + height])}`,
        `L ${at([x + r, y + height])}`,
        `Q ${at([x, y + height])} ${at([x, y + height - r])}`,
        `L ${at([x, y + r])}`,
        `Q ${at([x, y])} ${at([x + r, y])}`,
        'Z',
    ].join(' ');
}
