/**
 * A key with the modifiers that have to be held with it, as an app names it: `Alt+Shift+F`, `Mod+Shift+K` or `F2`.
 * `Mod` is ⌘ on a Mac and Ctrl elsewhere. Letters and digits are matched by where they are on the keyboard, so a
 * held Alt or Option, which changes the character typed, still counts.
 */
export interface Shortcut {
    key: string;
    code: string | null;
    alt: boolean;
    shift: boolean;
    ctrl: boolean;
    meta: boolean;
}

const MODIFIERS = ['alt', 'option', 'shift', 'ctrl', 'control', 'meta', 'cmd', 'command', 'mod'] as const;

export const isMac = (): boolean => {
    if (typeof navigator === 'undefined') {
        return false;
    }

    const platform =
        (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
        navigator.platform ??
        '';

    return /mac|iphone|ipad|ipod/i.test(platform);
};

/** The shortcut an app named, or null when it named none or one that has no key. */
export function parseShortcut(value: string | null | undefined, mac: boolean = isMac()): Shortcut | null {
    if (typeof value !== 'string' || value.trim() === '') {
        return null;
    }

    const parts = value.split('+').map((part) => part.trim().toLowerCase());
    const named = (...names: string[]): boolean => names.some((name) => parts.includes(name));
    const key = parts.filter((part) => part !== '' && !(MODIFIERS as readonly string[]).includes(part)).pop() ?? '';

    if (key === '') {
        return null;
    }

    const mod = named('mod');

    return {
        key,
        code: /^[a-z]$/.test(key) ? `Key${key.toUpperCase()}` : /^[0-9]$/.test(key) ? `Digit${key}` : null,
        alt: named('alt', 'option'),
        shift: named('shift'),
        ctrl: named('ctrl', 'control') || (mod && !mac),
        meta: named('meta', 'cmd', 'command') || (mod && mac),
    };
}

export function matches(shortcut: Shortcut, event: KeyboardEvent): boolean {
    const key = shortcut.code !== null ? event.code === shortcut.code : event.key.toLowerCase() === shortcut.key;

    return (
        key &&
        event.altKey === shortcut.alt &&
        event.shiftKey === shortcut.shift &&
        event.ctrlKey === shortcut.ctrl &&
        event.metaKey === shortcut.meta
    );
}

const keyName = (key: string): string => (key.length === 1 ? key.toUpperCase() : key.charAt(0).toUpperCase() + key.slice(1));

/** The shortcut as `aria-keyshortcuts` wants it. */
export function ariaShortcut(shortcut: Shortcut): string {
    return [
        shortcut.ctrl ? 'Control' : null,
        shortcut.meta ? 'Meta' : null,
        shortcut.alt ? 'Alt' : null,
        shortcut.shift ? 'Shift' : null,
        keyName(shortcut.key),
    ]
        .filter((part): part is string => part !== null)
        .join('+');
}

/** The shortcut as people read it: the symbols on a Mac, the names elsewhere. */
export function shortcutLabel(shortcut: Shortcut, mac: boolean = isMac()): string {
    if (mac) {
        return `${shortcut.ctrl ? '⌃' : ''}${shortcut.alt ? '⌥' : ''}${shortcut.shift ? '⇧' : ''}${shortcut.meta ? '⌘' : ''}${keyName(shortcut.key)}`;
    }

    return ariaShortcut(shortcut).replace('Control', 'Ctrl');
}

/** Whether a key is meant for what has the focus: typing in a field, a box of text or a select. */
export function isTyping(event: KeyboardEvent): boolean {
    const target = event.composedPath()[0];

    if (!(target instanceof HTMLElement)) {
        return false;
    }

    if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) {
        return true;
    }

    return (
        target instanceof HTMLInputElement &&
        !['button', 'checkbox', 'radio', 'submit', 'reset', 'range', 'color', 'file', 'image'].includes(target.type)
    );
}
