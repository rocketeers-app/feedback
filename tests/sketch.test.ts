import { describe, expect, it } from 'vitest';
import { arrowHead, FADE, HOLD, opacityAt } from '../src/sketch';

describe('opacityAt', () => {
    it('shows a line in full while it is drawn and for a moment after', () => {
        expect(opacityAt(null, 99_999)).toBe(1);
        expect(opacityAt(1_000, 1_000)).toBe(1);
        expect(opacityAt(1_000, 1_000 + HOLD)).toBe(1);
    });

    it('fades it away after that', () => {
        expect(opacityAt(1_000, 1_000 + HOLD + FADE / 2)).toBeCloseTo(0.5);
        expect(opacityAt(1_000, 1_000 + HOLD + FADE)).toBe(0);
        expect(opacityAt(1_000, 1_000 + HOLD + FADE * 3)).toBe(0);
    });

    it('takes it away at once without fading', () => {
        expect(opacityAt(1_000, 1_000 + HOLD + 1, 0)).toBe(0);
        expect(opacityAt(1_000, 1_000 + HOLD, 0)).toBe(1);
    });
});

describe('arrowHead', () => {
    it('puts both ends behind the tip, one on each side', () => {
        const [left, right] = arrowHead([0, 0], [100, 0], 10);

        expect(left[0]).toBeCloseTo(100 - 10 * Math.cos(Math.PI / 7));
        expect(right[0]).toBeCloseTo(left[0]);
        expect(left[1]).toBeCloseTo(10 * Math.sin(Math.PI / 7));
        expect(right[1]).toBeCloseTo(-left[1]);
    });

    it('turns with the arrow', () => {
        const [left, right] = arrowHead([0, 0], [0, 50], 10);

        expect(left[1]).toBeLessThan(50);
        expect(right[1]).toBeCloseTo(left[1]);
        expect(left[0]).toBeCloseTo(-right[0]);
        expect(Math.hypot(left[0], left[1] - 50)).toBeCloseTo(10);
    });
});
