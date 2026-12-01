import type { FeedbackAppearance, FeedbackColors } from './types.js';

const BASE_RADIUS = 8;

const MAX_RADIUS = 24;

const VARIABLES: Record<keyof FeedbackColors, string> = {
    accent: '--accent',
    accentInk: '--accent-ink',
    surface: '--surface',
    raised: '--raised',
    ink: '--ink',
    muted: '--ink-2',
    line: '--line',
};

/** A value that can sit in a declaration without ending it or opening another rule. */
const safe = (value: unknown): string | null => {
    if (typeof value !== 'string') {
        return null;
    }

    const text = value.trim();

    return text === '' || /[;{}<>\\\n\r]|\/\*/.test(text) ? null : text;
};

const colour = (value: unknown): string | null => {
    const text = safe(value);

    if (text === null) {
        return null;
    }

    return typeof CSS === 'undefined' || typeof CSS.supports !== 'function' || CSS.supports('color', text) ? text : null;
};

const colours = (colors: FeedbackColors | undefined): string[] =>
    (Object.keys(VARIABLES) as (keyof FeedbackColors)[]).flatMap((name) => {
        const value = colour(colors?.[name]);

        return value === null ? [] : [`${VARIABLES[name]}: ${value};`];
    });

const rule = (selector: string, declarations: string[]): string =>
    declarations.length === 0 ? '' : `${selector} { ${declarations.join(' ')} }\n`;

/**
 * The look an app asks for, as a few rules that follow the widget's own stylesheet. Colours named at the top are for
 * the light theme and those under `dark` for the dark one, so a theme the app says nothing about keeps the widget's
 * own. The font and the roundness hold in both. A value the browser does not take as a colour is left out, which
 * leaves the widget's own in place.
 */
export function appearanceCss(accent: string, appearance: FeedbackAppearance | null | undefined): string {
    const light = colours({ ...appearance, accent });
    const dark = colours(appearance?.dark);
    const font = safe(appearance?.font);
    const radius = appearance?.radius;

    if (font !== null) {
        light.push(`--font: ${font};`);
    }

    if (typeof radius === 'number' && Number.isFinite(radius)) {
        light.push(`--round: ${Math.min(MAX_RADIUS, Math.max(0, radius)) / BASE_RADIUS};`);
    }

    return (
        rule('.root', light) +
        rule(".root[data-theme='dark']", dark) +
        (dark.length === 0 ? '' : `@media (prefers-color-scheme: dark) {\n${rule(".root[data-theme='auto']", dark)}}\n`)
    );
}
