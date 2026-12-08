import type { PointerRect, Size } from './element.js';
import { HALO_COLOUR, MARK_HALO, MARK_WIDTH, markPath, type Mark } from './marks.js';

export interface Focus {
    x: number;
    y: number;
    width: number;
    height: number;
    page: Size;
}

/** The shape of the cut-out kept per spot: as wide as the panel shows it, and a little higher than a bar of text. */
export const THUMB_SIZE: Size = { width: 360, height: 150 };

const MARGIN = 0.4;
const MIN_MARGIN = 24;
const MIN_WIDTH = 320;
const DENSITY = 2;
const QUALITY = 0.82;

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(value, max));

/**
 * The part of a page to show in a box of a given shape so that what was pointed at sits in the middle, with some of
 * the page around it for context, in pixels of the page. Without a known spot it is the top of the page.
 */
export function regionOf(focus: Focus | null, page: Size, box: Size): PointerRect {
    const ratio = box.width / box.height;

    if (!focus) {
        const width = page.width;

        return { x: 0, y: 0, width, height: Math.min(page.height, width / ratio) };
    }

    const margin = Math.max(MIN_MARGIN, Math.max(focus.width, focus.height) * MARGIN);
    let width = Math.max(focus.width + margin * 2, Math.min(MIN_WIDTH, page.width));
    let height = focus.height + margin * 2;

    if (width / height < ratio) {
        width = height * ratio;
    } else {
        height = width / ratio;
    }

    if (width > page.width) {
        width = page.width;
        height = width / ratio;
    }

    const x = clamp(focus.x + focus.width / 2 - width / 2, 0, Math.max(0, page.width - width));
    const y = clamp(focus.y + focus.height / 2 - height / 2, 0, Math.max(0, page.height - height));

    return { x, y, width, height: Math.min(height, page.height - y) };
}

/** Where a set of elements sits on the page, as one box around all of them, with the size of the page at that time. */
export function focusOf(elements: Element[]): Focus | null {
    const rects = elements
        .filter((element) => element.isConnected)
        .map((element) => element.getBoundingClientRect())
        .filter((rect) => rect.width > 0 || rect.height > 0);

    if (rects.length === 0) {
        return null;
    }

    const left = Math.min(...rects.map((rect) => rect.left));
    const top = Math.min(...rects.map((rect) => rect.top));
    const right = Math.max(...rects.map((rect) => rect.right));
    const bottom = Math.max(...rects.map((rect) => rect.bottom));

    return {
        x: left + window.scrollX,
        y: top + window.scrollY,
        width: right - left,
        height: bottom - top,
        page: pageSize(),
    };
}

/** The part of the page that is in view, for a spot about the whole page. */
export function viewFocus(): Focus {
    return {
        x: window.scrollX,
        y: window.scrollY,
        width: window.innerWidth,
        height: window.innerHeight,
        page: pageSize(),
    };
}

const pageSize = (): Size => {
    const page = document.documentElement;

    return {
        width: Math.max(page.scrollWidth, page.clientWidth),
        height: Math.max(page.scrollHeight, page.clientHeight),
    };
};

/**
 * A small JPEG cut out of a screenshot of a whole page, around the spot. Null where the browser cannot decode or draw
 * images off screen, in which case the screenshot itself is shown.
 */
export async function thumbnailOf(screenshot: Blob, focus: Focus | null): Promise<Blob | null> {
    if (typeof createImageBitmap !== 'function') {
        return null;
    }

    try {
        const bitmap = await createImageBitmap(screenshot);
        const page = focus?.page ?? { width: bitmap.width, height: bitmap.height };
        const scale = bitmap.width / page.width;
        const region = regionOf(focus, page, THUMB_SIZE);
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');

        canvas.width = THUMB_SIZE.width * DENSITY;
        canvas.height = Math.round((THUMB_SIZE.width * DENSITY * region.height) / region.width);

        if (!context) {
            bitmap.close();

            return null;
        }

        context.drawImage(
            bitmap,
            region.x * scale,
            region.y * scale,
            region.width * scale,
            region.height * scale,
            0,
            0,
            canvas.width,
            canvas.height,
        );
        bitmap.close();

        return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    } catch {
        return null;
    }
}

/** The part of the page the picture of a spot shows, which is where its marks are drawn. Null without a known spot. */
export function shotRegion(focus: Focus | null): PointerRect | null {
    return focus ? regionOf(focus, focus.page, THUMB_SIZE) : null;
}

/** How many pixels of the page one pixel of the picture of a spot covers, as the panel shows it. */
export const markUnit = (region: PointerRect): number => Math.max(1, region.width / THUMB_SIZE.width);

/**
 * The screenshot of a spot with the marks drawn on it burnt in, as they were seen in the panel: the same lines, as
 * thick against the picture, in the accent with a white halo. The screenshot itself when there are no marks, when the
 * spot is not known or when the browser cannot draw it.
 */
export async function annotate(screenshot: Blob, marks: Mark[], focus: Focus | null, colour: string): Promise<Blob> {
    const region = shotRegion(focus);

    if (marks.length === 0 || !focus || !region || typeof createImageBitmap !== 'function' || typeof Path2D !== 'function') {
        return screenshot;
    }

    try {
        const bitmap = await createImageBitmap(screenshot);
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        const scale = bitmap.width / focus.page.width;
        const unit = markUnit(region);

        canvas.width = bitmap.width;
        canvas.height = bitmap.height;

        if (!context) {
            bitmap.close();

            return screenshot;
        }

        context.drawImage(bitmap, 0, 0);
        bitmap.close();
        context.setTransform(scale, 0, 0, scale, 0, 0);
        context.lineCap = 'round';
        context.lineJoin = 'round';

        marks.forEach((mark) => {
            const path = new Path2D(markPath(mark, unit));

            context.strokeStyle = HALO_COLOUR;
            context.lineWidth = (MARK_WIDTH + MARK_HALO * 2) * unit;
            context.stroke(path);
            context.strokeStyle = colour;
            context.lineWidth = MARK_WIDTH * unit;
            context.stroke(path);
        });

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));

        return blob ?? screenshot;
    } catch {
        return screenshot;
    }
}
