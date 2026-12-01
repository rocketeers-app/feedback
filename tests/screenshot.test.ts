import { describe, expect, it } from 'vitest';
import { dropUnnameable } from '../src/screenshot';

describe('dropUnnameable', () => {
    it('takes away the attributes an SVG image cannot carry and keeps the rest', () => {
        const holder = document.createElement('div');

        holder.innerHTML =
            '<a href="/orders" class="link" data-id="1" aria-label="Orders" wire:navigate x-on:click.prevent="go()" @click="go()" :class="x">Orders</a>';

        const link = holder.firstElementChild as HTMLElement;

        dropUnnameable(link);

        expect(link.getAttributeNames().sort()).toEqual(['aria-label', 'class', 'data-id', 'href']);
    });

    it('keeps the namespaced attributes of an SVG', () => {
        const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');

        use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#icon');
        dropUnnameable(use);

        expect(use.getAttributeNS('http://www.w3.org/1999/xlink', 'href')).toBe('#icon');
    });

    it('leaves a text node alone', () => {
        expect(() => dropUnnameable(document.createTextNode('text'))).not.toThrow();
    });
});
