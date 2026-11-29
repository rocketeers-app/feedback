import { beforeEach, describe, expect, it } from 'vitest';
import {
    cardPlacement,
    describe as describeElement,
    labelOf,
    selectorOf,
    textOf,
} from '../src/element';

const find = (selector: string): Element => {
    const element = document.querySelector(selector);

    if (!element) {
        throw new Error(`Nothing matches ${selector}.`);
    }

    return element;
};

describe('cardPlacement', () => {
    const card = { width: 340, height: 236 };
    const viewport = { width: 1440, height: 900 };

    it('puts the card to the right of the element, level with its top', () => {
        expect(
            cardPlacement({ x: 200, y: 120, width: 300, height: 40 }, card, viewport),
        ).toEqual({ left: 516, top: 120 });
    });

    it('puts the card to the left when the right has no room', () => {
        expect(
            cardPlacement({ x: 1000, y: 120, width: 300, height: 40 }, card, viewport),
        ).toEqual({ left: 644, top: 120 });
    });

    it('puts the card below an element as wide as the window', () => {
        expect(
            cardPlacement({ x: 0, y: 100, width: 1440, height: 200 }, card, viewport),
        ).toEqual({ left: 12, top: 316 });
    });

    it('puts the card above a wide element at the bottom of the window', () => {
        expect(
            cardPlacement({ x: 0, y: 700, width: 1440, height: 150 }, card, viewport),
        ).toEqual({ left: 12, top: 448 });
    });

    it('keeps the card inside the window for an element low on the page', () => {
        expect(
            cardPlacement({ x: 200, y: 860, width: 300, height: 30 }, card, viewport),
        ).toEqual({ left: 516, top: 652 });
    });

    it('keeps the card inside a window narrower than the card and its margins', () => {
        expect(
            cardPlacement(
                { x: 20, y: 40, width: 280, height: 40 },
                { width: 296, height: 236 },
                { width: 320, height: 640 },
            ),
        ).toEqual({ left: 12, top: 96 });
    });
});

describe('selectorOf', () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <main>
                <button id="save">Save</button>
                <button data-testid="deploy">Deploy</button>
                <ul><li>One</li><li>Two</li></ul>
                <ul><li>Three</li><li>Four</li></ul>
                <section><div><div><div><div><div><div><span>Deep</span></div></div></div></div></div></div></section>
                <section><div><div><div><div><div><div><span>Deeper</span></div></div></div></div></div></div></section>
            </main>
        `;
    });

    it('names an element by its id when the id is unique', () => {
        expect(selectorOf(find('#save'))).toBe('#save');
    });

    it('names an element by its test id', () => {
        expect(selectorOf(find('[data-testid="deploy"]'))).toBe('button[data-testid="deploy"]');
    });

    it('counts among siblings of the same tag and climbs until the selector is unique', () => {
        const item = find('ul:nth-of-type(2) > li:nth-of-type(2)');

        expect(selectorOf(item)).toBe('ul:nth-of-type(2) > li:nth-of-type(2)');
        expect(document.querySelectorAll(selectorOf(item))).toHaveLength(1);
    });

    it('stops climbing after six levels', () => {
        expect(selectorOf(find('section:nth-of-type(2) span')).split(' > ')).toHaveLength(6);
    });

    it('names the body by its tag', () => {
        expect(selectorOf(document.body)).toBe('body');
    });
});

describe('labelOf', () => {
    it('reads the name off the element itself', () => {
        document.body.innerHTML = '<p>Hello   world</p><input placeholder="Search servers">';

        expect(labelOf(find('p'))).toBe('p · Hello world');
        expect(labelOf(find('input'))).toBe('input · Search servers');
    });

    it('falls back to the nearest named element around it', () => {
        document.body.innerHTML =
            '<button aria-label="Close dialog"><svg><path d="M0 0"></path></svg></button>';

        expect(labelOf(find('path'))).toBe('button · Close dialog');
    });

    it('is the tag alone when nothing around it has a name', () => {
        document.body.innerHTML = '<div><span></span></div>';

        expect(labelOf(find('span'))).toBe('span');
    });

    it('cuts a long text to forty characters', () => {
        document.body.innerHTML = `<p>${'a'.repeat(80)}</p>`;

        expect(labelOf(find('p'))).toBe(`p · ${'a'.repeat(40)}`);
    });
});

describe('textOf', () => {
    it('collapses whitespace', () => {
        document.body.innerHTML = '<p>  Deploy\n   now <b>please</b> </p>';

        expect(textOf(find('p'))).toBe('Deploy now please');
    });

    it('cuts the text to three hundred characters', () => {
        document.body.innerHTML = `<p>${'b'.repeat(400)}</p>`;

        expect(textOf(find('p'))).toHaveLength(300);
    });
});

describe('describe', () => {
    it('records the element with the page it was on', () => {
        document.title = 'Servers';
        document.body.innerHTML = '<button id="save">Save</button>';

        expect(describeElement(find('#save'))).toEqual({
            element: find('#save'),
            selector: '#save',
            label: 'button · Save',
            text: 'Save',
            url: window.location.href,
            title: 'Servers',
            viewport: { width: window.innerWidth, height: window.innerHeight },
        });
    });
});
