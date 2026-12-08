import { describe, expect, it } from 'vitest';
import { markUnit, regionOf, shotRegion, THUMB_SIZE } from '../src/crop';
import { MAX_MARKS, markPath, marksOf } from '../src/marks';

describe('markPath', () => {
    it('draws a pen stroke through its points', () => {
        expect(markPath({ tool: 'pen', points: [[0, 0], [10, 10], [20, 0]] }, 1)).toBe('M 0 0 Q 10 10 15 5 L 20 0');
    });

    it('draws a dot for a pen stroke of one point', () => {
        expect(markPath({ tool: 'pen', points: [[5, 5]] }, 1)).toBe('M 5 5 L 5 5');
    });

    it('draws an arrow with a head that grows with the zoom of the picture', () => {
        const small = markPath({ tool: 'arrow', points: [[0, 0], [100, 0]] }, 1);
        const large = markPath({ tool: 'arrow', points: [[0, 0], [100, 0]] }, 2);

        expect(small.startsWith('M 0 0 L 100 0 M ')).toBe(true);
        expect(small).not.toBe(large);
    });

    it('draws a short arrow as a line only', () => {
        expect(markPath({ tool: 'arrow', points: [[0, 0], [2, 0]] }, 1)).toBe('M 0 0 L 2 0');
    });

    it('draws a box with rounded corners whichever way it was dragged', () => {
        const forward = markPath({ tool: 'box', points: [[10, 10], [110, 60]] }, 1);
        const backward = markPath({ tool: 'box', points: [[110, 60], [10, 10]] }, 1);

        expect(forward).toBe(backward);
        expect(forward.startsWith('M 18 10 L 102 10 Q 110 10 110 18')).toBe(true);
        expect(forward.endsWith('Z')).toBe(true);
    });
});

describe('marksOf', () => {
    it('keeps no more marks than a spot can hold', () => {
        const marks = Array.from({ length: MAX_MARKS + 5 }, () => ({ tool: 'box', points: [[0, 0], [5, 5]] }));

        expect(marksOf(marks)).toHaveLength(MAX_MARKS);
        expect(marksOf('nope')).toEqual([]);
    });
});

describe('the picture a spot is drawn on', () => {
    it('is the part of the page the cut-out shows, so marks land where they were drawn', () => {
        const focus = { x: 400, y: 900, width: 120, height: 40, page: { width: 1440, height: 3000 } };

        expect(shotRegion(focus)).toEqual(regionOf(focus, focus.page, THUMB_SIZE));
        expect(shotRegion(null)).toBeNull();
    });

    it('scales the lines along with how far the picture is zoomed out', () => {
        expect(markUnit({ x: 0, y: 0, width: THUMB_SIZE.width * 3, height: 100 })).toBe(3);
        expect(markUnit({ x: 0, y: 0, width: 100, height: 40 })).toBe(1);
    });
});
