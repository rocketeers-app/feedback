import { describe, expect, it } from 'vitest';
import { regionOf } from '../src/crop';

const page = { width: 1440, height: 3000 };
const box = { width: 360, height: 150 };

describe('regionOf', () => {
    it('puts the spot in the middle with some of the page around it, in the shape of the box', () => {
        const region = regionOf({ x: 600, y: 1200, width: 120, height: 40, page }, page, box);

        expect(region.width / region.height).toBeCloseTo(box.width / box.height, 5);
        expect(region.x + region.width / 2).toBeCloseTo(660, 5);
        expect(region.y + region.height / 2).toBeCloseTo(1220, 5);
        expect(region.width).toBeGreaterThan(120);
    });

    it('stays inside the page near its edges', () => {
        const region = regionOf({ x: 0, y: 0, width: 80, height: 30, page }, page, box);

        expect(region.x).toBe(0);
        expect(region.y).toBe(0);
    });

    it('is the top of the page when it is not known where the spot was', () => {
        expect(regionOf(null, page, box)).toEqual({ x: 0, y: 0, width: 1440, height: 600 });
    });

    it('is never wider than the page', () => {
        const region = regionOf({ x: 0, y: 100, width: 1440, height: 2000, page }, page, box);

        expect(region.width).toBeLessThanOrEqual(page.width);
    });
});
