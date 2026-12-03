export type SketchTool = 'pen' | 'arrow' | 'box';

export type Point = readonly [number, number];

interface Shape {
    tool: SketchTool;
    points: Point[];
    done: number | null;
}

/** How long a finished line stays fully visible, and how long it then takes to fade away. */
export const HOLD = 2_500;
export const FADE = 600;

const WIDTH = 4;
const HALO = 3;
const HALO_COLOUR = 'rgb(255 255 255 / 0.85)';
const STEP = 1.5;

/** How visible a line is at a moment: fully until it has been held long enough, then fading, then gone at 0. */
export function opacityAt(done: number | null, now: number, fade: number = FADE): number {
    if (done === null) {
        return 1;
    }

    const age = now - done - HOLD;

    if (age <= 0) {
        return 1;
    }

    return fade <= 0 ? 0 : Math.max(0, 1 - age / fade);
}

/** The two ends of the head of an arrow that points from one point to another, each `size` back from the tip. */
export function arrowHead(from: Point, to: Point, size: number): [Point, Point] {
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const spread = Math.PI / 7;
    const end = (turn: number): Point => [
        to[0] - size * Math.cos(angle + turn),
        to[1] - size * Math.sin(angle + turn),
    ];

    return [end(-spread), end(spread)];
}

const reducedMotion = (): boolean =>
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A layer to draw on during a recording, like a laser pointer: pen, arrow or box, each fading away a moment after it is
 * drawn. It lives apart from the views, which render again many times a second while recording, so its pixels are its
 * own. The tab itself is recorded, so whatever is drawn here is in the video.
 */
export class Sketch {
    tool: SketchTool = 'pen';

    color = '#c2185b';

    private canvas: HTMLCanvasElement | null = null;

    private context: CanvasRenderingContext2D | null = null;

    private shapes: Shape[] = [];

    private current: { shape: Shape; pointer: number } | null = null;

    private frame = 0;

    attach(canvas: HTMLCanvasElement): void {
        this.destroy();
        this.canvas = canvas;
        this.context = canvas.getContext('2d');
        this.fit();
        window.addEventListener('pointerdown', this.down, true);
        window.addEventListener('resize', this.fit);
        canvas.addEventListener('pointermove', this.move);
        canvas.addEventListener('pointerup', this.up);
        canvas.addEventListener('pointercancel', this.up);
        canvas.addEventListener('lostpointercapture', this.up);
    }

    destroy(): void {
        const canvas = this.canvas;

        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.shapes = [];
        this.current = null;
        this.canvas = null;
        this.context = null;
        window.removeEventListener('pointerdown', this.down, true);
        window.removeEventListener('resize', this.fit);
        canvas?.removeEventListener('pointermove', this.move);
        canvas?.removeEventListener('pointerup', this.up);
        canvas?.removeEventListener('pointercancel', this.up);
        canvas?.removeEventListener('lostpointercapture', this.up);
    }

    private readonly fit = (): void => {
        const canvas = this.canvas;

        if (!canvas) {
            return;
        }

        const ratio = window.devicePixelRatio || 1;

        canvas.width = Math.round(window.innerWidth * ratio);
        canvas.height = Math.round(window.innerHeight * ratio);
        this.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
        this.schedule();
    };

    /**
     * The host keeps a press in the widget from going on to the page by stopping it on the window, before it reaches
     * the canvas, so the press is taken there as well, when the canvas is what it is on.
     */
    private readonly down = (event: PointerEvent): void => {
        const canvas = this.canvas;

        if (!canvas || event.composedPath()[0] !== canvas || event.button !== 0 || this.current) {
            return;
        }

        event.preventDefault();

        const point: Point = [event.clientX, event.clientY];

        this.current = {
            shape: { tool: this.tool, points: this.tool === 'pen' ? [point] : [point, point], done: null },
            pointer: event.pointerId,
        };
        this.shapes.push(this.current.shape);

        try {
            canvas.setPointerCapture(event.pointerId);
        } catch {
            // The pointer may be gone already; the stroke still ends on the next up.
        }

        this.schedule();
    };

    private readonly move = (event: PointerEvent): void => {
        const current = this.current;

        if (!current || event.pointerId !== current.pointer) {
            return;
        }

        const { shape } = current;
        const point: Point = [event.clientX, event.clientY];

        if (shape.tool === 'pen') {
            const last = shape.points[shape.points.length - 1];

            if (last && Math.hypot(point[0] - last[0], point[1] - last[1]) < STEP) {
                return;
            }

            shape.points.push(point);
        } else {
            shape.points[1] = point;
        }

        this.schedule();
    };

    private readonly up = (event: PointerEvent): void => {
        const current = this.current;

        if (!current || event.pointerId !== current.pointer) {
            return;
        }

        current.shape.done = performance.now();
        this.current = null;
        this.schedule();
    };

    private schedule(): void {
        if (this.frame === 0 && this.canvas) {
            this.frame = requestAnimationFrame(this.paint);
        }
    }

    private readonly paint = (): void => {
        this.frame = 0;

        const canvas = this.canvas;
        const context = this.context;
        const now = performance.now();
        const fade = reducedMotion() ? 0 : FADE;

        this.shapes = this.shapes.filter((shape) => opacityAt(shape.done, now, fade) > 0);

        if (!canvas || !context) {
            return;
        }

        context.clearRect(0, 0, canvas.width, canvas.height);
        context.lineCap = 'round';
        context.lineJoin = 'round';

        this.shapes.forEach((shape) => {
            context.globalAlpha = opacityAt(shape.done, now, fade);
            this.stroke(context, shape, HALO_COLOUR, WIDTH + HALO * 2);
            this.stroke(context, shape, this.color, WIDTH);
        });
        context.globalAlpha = 1;

        if (this.shapes.length > 0) {
            this.schedule();
        }
    };

    private stroke(context: CanvasRenderingContext2D, shape: Shape, colour: string, width: number): void {
        const [first, second] = shape.points;

        if (!first) {
            return;
        }

        context.strokeStyle = colour;
        context.lineWidth = width;
        context.beginPath();

        if (shape.tool === 'pen') {
            pen(context, shape.points);
        } else if (shape.tool === 'arrow' && second) {
            arrow(context, first, second);
        } else if (shape.tool === 'box' && second) {
            box(context, first, second);
        }

        context.stroke();
    }
}

function pen(context: CanvasRenderingContext2D, points: Point[]): void {
    const [first] = points;

    if (!first) {
        return;
    }

    context.moveTo(first[0], first[1]);

    if (points.length === 1) {
        context.lineTo(first[0] + 0.01, first[1]);

        return;
    }

    for (let index = 1; index < points.length - 1; index++) {
        const point = points[index] as Point;
        const next = points[index + 1] as Point;

        context.quadraticCurveTo(point[0], point[1], (point[0] + next[0]) / 2, (point[1] + next[1]) / 2);
    }

    const last = points[points.length - 1] as Point;

    context.lineTo(last[0], last[1]);
}

function arrow(context: CanvasRenderingContext2D, from: Point, to: Point): void {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);

    context.moveTo(from[0], from[1]);
    context.lineTo(to[0], to[1]);

    if (length < 4) {
        return;
    }

    const [left, right] = arrowHead(from, to, Math.min(20, Math.max(10, length / 3)));

    context.moveTo(left[0], left[1]);
    context.lineTo(to[0], to[1]);
    context.lineTo(right[0], right[1]);
}

function box(context: CanvasRenderingContext2D, from: Point, to: Point): void {
    const x = Math.min(from[0], to[0]);
    const y = Math.min(from[1], to[1]);
    const width = Math.abs(to[0] - from[0]);
    const height = Math.abs(to[1] - from[1]);
    const radius = Math.min(8, width / 2, height / 2);

    if (typeof context.roundRect === 'function') {
        context.roundRect(x, y, width, height, radius);
    } else {
        context.rect(x, y, width, height);
    }
}
