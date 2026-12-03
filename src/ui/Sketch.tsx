import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Controller } from '../controller.js';
import { Sketch as Layer } from '../sketch.js';

/**
 * The layer to draw on while recording. The lines belong to the layer itself, so the many renders of a recording
 * leave them alone; this only hands it the tool and the colour, and lets the page through while drawing is off.
 */
export function Sketch({ c }: { c: Controller }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const layer = useRef<Layer | null>(null);

    useLayoutEffect(() => {
        const sketch = new Layer();

        if (canvas.current) {
            sketch.attach(canvas.current);
        }

        layer.current = sketch;

        return () => {
            sketch.destroy();
            layer.current = null;
        };
    }, []);

    useLayoutEffect(() => {
        if (layer.current) {
            layer.current.tool = c.tool;
            layer.current.color = c.accent;
        }
    }, [c.tool, c.accent]);

    return <canvas ref={canvas} class="sketch" data-on={c.drawing ? 'true' : 'false'} aria-hidden="true" />;
}
