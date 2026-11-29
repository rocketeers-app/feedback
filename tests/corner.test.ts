import { describe, expect, it } from 'vitest';
import { clampCornerOffset, parseCornerOffset } from '../src/corner';

const size = { width: 48, height: 68 };
const viewport = { width: 1280, height: 800 };

describe('parseCornerOffset', () => {
    it('reads a stored offset', () => {
        expect(parseCornerOffset('{"right":120,"bottom":40}')).toEqual({
            right: 120,
            bottom: 40,
        });
    });

    it('ignores nothing stored, broken json and incomplete offsets', () => {
        expect(parseCornerOffset(null)).toBeNull();
        expect(parseCornerOffset('{right')).toBeNull();
        expect(parseCornerOffset('{"right":120}')).toBeNull();
        expect(parseCornerOffset('{"right":"120","bottom":40}')).toBeNull();
    });
});

describe('clampCornerOffset', () => {
    it('keeps an offset that fits', () => {
        expect(clampCornerOffset({ right: 200, bottom: 100 }, size, viewport, 8)).toEqual({
            right: 200,
            bottom: 100,
        });
    });

    it('keeps the element off the near edges', () => {
        expect(clampCornerOffset({ right: -40, bottom: 2 }, size, viewport, 8)).toEqual({
            right: 8,
            bottom: 8,
        });
    });

    it('pulls the element back on screen when the window shrank', () => {
        expect(clampCornerOffset({ right: 2000, bottom: 2000 }, size, viewport, 8)).toEqual({
            right: 1224,
            bottom: 724,
        });
    });

    it('rounds to whole pixels', () => {
        expect(clampCornerOffset({ right: 100.6, bottom: 50.2 }, size, viewport, 8)).toEqual({
            right: 101,
            bottom: 50,
        });
    });

    it('lets the element sit against the edge without a margin', () => {
        expect(clampCornerOffset({ right: 0, bottom: 320 }, size, viewport, 0)).toEqual({
            right: 0,
            bottom: 320,
        });
    });
});
