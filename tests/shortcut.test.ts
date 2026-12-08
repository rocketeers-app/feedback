import { describe, expect, it } from 'vitest';
import { ariaShortcut, isTyping, matches, parseShortcut, shortcutLabel } from '../src/shortcut';

const press = (init: KeyboardEventInit): KeyboardEvent => new KeyboardEvent('keydown', init);

describe('parseShortcut', () => {
    it('has none when none is named', () => {
        expect(parseShortcut(undefined)).toBeNull();
        expect(parseShortcut(null)).toBeNull();
        expect(parseShortcut('  ')).toBeNull();
        expect(parseShortcut('Alt+Shift')).toBeNull();
    });

    it('reads Mod as Command on a Mac and Ctrl elsewhere', () => {
        expect(parseShortcut('Mod+K', true)).toMatchObject({ meta: true, ctrl: false, code: 'KeyK' });
        expect(parseShortcut('Mod+K', false)).toMatchObject({ meta: false, ctrl: true, code: 'KeyK' });
    });
});

describe('matches', () => {
    const shortcut = parseShortcut('Alt+Shift+F', false);

    it('matches a letter by its place on the keyboard, whatever Alt makes it type', () => {
        expect(shortcut && matches(shortcut, press({ key: 'Ï', code: 'KeyF', altKey: true, shiftKey: true }))).toBe(true);
    });

    it('wants exactly the modifiers named', () => {
        expect(shortcut && matches(shortcut, press({ key: 'F', code: 'KeyF', shiftKey: true }))).toBe(false);
        expect(
            shortcut && matches(shortcut, press({ key: 'F', code: 'KeyF', altKey: true, shiftKey: true, ctrlKey: true })),
        ).toBe(false);
    });

    it('matches a key that is not a letter or digit by its name', () => {
        const help = parseShortcut('F2', false);

        expect(help && matches(help, press({ key: 'F2', code: 'F2' }))).toBe(true);
    });
});

describe('labels', () => {
    it('names the shortcut for assistive technology and for people', () => {
        const shortcut = parseShortcut('Mod+Shift+K', false);
        const mac = parseShortcut('Mod+Shift+K', true);

        expect(shortcut && ariaShortcut(shortcut)).toBe('Control+Shift+K');
        expect(shortcut && shortcutLabel(shortcut, false)).toBe('Ctrl+Shift+K');
        expect(mac && shortcutLabel(mac, true)).toBe('⇧⌘K');
    });
});

describe('isTyping', () => {
    it('knows a key meant for a field', () => {
        const input = document.createElement('input');
        const checkbox = Object.assign(document.createElement('input'), { type: 'checkbox' });
        const event = (target: Element): KeyboardEvent => {
            const fired = new KeyboardEvent('keydown', { bubbles: true, composed: true });
            let typed = false;

            target.addEventListener('keydown', (inner) => {
                typed = isTyping(inner as KeyboardEvent);
            });
            document.body.append(target);
            target.dispatchEvent(fired);
            target.remove();

            return Object.assign(fired, { typed });
        };

        expect((event(input) as KeyboardEvent & { typed: boolean }).typed).toBe(true);
        expect((event(checkbox) as KeyboardEvent & { typed: boolean }).typed).toBe(false);
    });
});
