import { describe, expect, it } from 'vitest';
import { appearanceCss } from '../src/appearance';

describe('appearanceCss', () => {
    it('sets only the accent when nothing else is asked for', () => {
        expect(appearanceCss('#c2185b', null)).toBe('.root { --accent: #c2185b; }\n');
    });

    it('writes the light colours, the font and the roundness on the root', () => {
        const css = appearanceCss('#0f766e', {
            accentInk: '#fff',
            surface: '#fffdf8',
            muted: '#78716c',
            font: "'Inter', sans-serif",
            radius: 4,
        });

        expect(css).toBe(
            ".root { --accent: #0f766e; --accent-ink: #fff; --surface: #fffdf8; --ink-2: #78716c; --font: 'Inter', sans-serif; --round: 0.5; }\n",
        );
    });

    it('keeps the dark colours to the dark theme, named or followed from the system', () => {
        const css = appearanceCss('#0f766e', { dark: { accent: '#2dd4bf', surface: '#1c1917' } });

        expect(css).toContain(".root[data-theme='dark'] { --accent: #2dd4bf; --surface: #1c1917; }");
        expect(css).toContain("@media (prefers-color-scheme: dark) {\n.root[data-theme='auto'] { --accent: #2dd4bf; --surface: #1c1917; }");
    });

    it('leaves out a value that would end the declaration', () => {
        const css = appearanceCss('#0f766e', { surface: 'red; } * { display: none', font: 'x } .root { color: red' });

        expect(css).toBe('.root { --accent: #0f766e; }\n');
    });

    it('holds the radius between square and 24 pixels', () => {
        expect(appearanceCss('#000', { radius: -5 })).toContain('--round: 0;');
        expect(appearanceCss('#000', { radius: 99 })).toContain('--round: 3;');
        expect(appearanceCss('#000', { radius: Number.NaN })).not.toContain('--round');
    });
});
