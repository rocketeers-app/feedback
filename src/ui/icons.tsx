import type { JSX } from 'preact';

const SHAPES = {
    point: <path d="M5 4.5 19.5 10l-6.2 2.4-2.6 6.4z" fill="currentColor" stroke-linejoin="round" />,
    pin: <path d="M12 3.5a7.5 7.5 0 0 1 7.5 7.5v8.5H11A7.5 7.5 0 0 1 12 3.5z" />,
    record: <circle cx="12" cy="12" r="5.5" fill="currentColor" stroke="none" />,
    stop: <rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor" stroke="none" />,
    close: <path d="M17 7 7 17M7 7l10 10" />,
    minus: <path d="M6 12h12" />,
    trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />,
    video: (
        <>
            <rect x="3" y="6" width="12" height="12" rx="2" />
            <path d="m21 8-6 4 6 4z" />
        </>
    ),
    play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />,
    noImage: <path d="M4 4l16 16M9.5 4H18a2 2 0 0 1 2 2v8.5M20 18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6" />,
    check: <path d="m6 12.5 4 4 8-9" />,
    page: (
        <>
            <rect x="4" y="4" width="16" height="16" rx="2" />
            <path d="M4 9h16" />
        </>
    ),
} satisfies Record<string, JSX.Element>;

export type IconName = keyof typeof SHAPES;

export function Icon({ name }: { name: IconName }) {
    return (
        <svg
            class="icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            {SHAPES[name]}
        </svg>
    );
}
