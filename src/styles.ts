export const PICKING_STYLES: string =
    'body { pointer-events: auto !important; } *, *::before, *::after { cursor: crosshair !important; }';

/**
 * One visual system for a layer that sits on top of somebody else's app. Everything is quiet and takes the colours of
 * the theme, except the numbered pin: the same shape, colour and number mark a spot on the page, in the bar, in the
 * panel and in the note beside it, with its sharp corner pointing at what it is about.
 */
export const STYLES: string = `
:host {
    all: initial !important;
    display: block !important;
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 0 !important;
    height: 0 !important;
    z-index: 2147483647 !important;
    pointer-events: none !important;
}

.root {
    --accent: #c2185b;
    --accent-ink: #ffffff;
    --accent-wash: color-mix(in srgb, var(--accent) 10%, transparent);
    --accent-line: color-mix(in srgb, var(--accent) 55%, transparent);
    --surface: #ffffff;
    --raised: #f5f5f7;
    --ink: #1d1e23;
    --ink-2: #5f6270;
    --line: #e2e3e8;
    --danger: #b42318;
    --danger-wash: #fef3f2;
    --ring: #ffffff;
    --shadow: 0 1px 2px rgb(20 21 28 / 0.06), 0 10px 28px -6px rgb(20 21 28 / 0.22);
    --shadow-low: 0 1px 2px rgb(20 21 28 / 0.08), 0 4px 12px -4px rgb(20 21 28 / 0.16);
    --font: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    --ease: cubic-bezier(0.2, 0.8, 0.2, 1);
    --pin: 22px;
    --round: 1;

    color: var(--ink);
    font: 400 14px/1.45 var(--font);
    letter-spacing: normal;
    text-align: left;
    -webkit-font-smoothing: antialiased;
}

.root[data-theme='dark'] {
    --surface: #1e1f25;
    --raised: #272930;
    --ink: #ecedf2;
    --ink-2: #a1a4b0;
    --line: #363842;
    --danger: #f97066;
    --danger-wash: color-mix(in srgb, #f97066 14%, transparent);
    --shadow: 0 1px 2px rgb(0 0 0 / 0.4), 0 12px 32px -6px rgb(0 0 0 / 0.6);
    --shadow-low: 0 1px 2px rgb(0 0 0 / 0.4), 0 6px 16px -6px rgb(0 0 0 / 0.5);
}

@media (prefers-color-scheme: dark) {
    .root[data-theme='auto'] {
        --surface: #1e1f25;
        --raised: #272930;
        --ink: #ecedf2;
        --ink-2: #a1a4b0;
        --line: #363842;
        --danger: #f97066;
        --danger-wash: color-mix(in srgb, #f97066 14%, transparent);
        --shadow: 0 1px 2px rgb(0 0 0 / 0.4), 0 12px 32px -6px rgb(0 0 0 / 0.6);
        --shadow-low: 0 1px 2px rgb(0 0 0 / 0.4), 0 6px 16px -6px rgb(0 0 0 / 0.5);
    }
}

*, *::before, *::after {
    box-sizing: border-box;
}

[hidden] {
    display: none !important;
}

button, textarea {
    margin: 0;
    font: inherit;
    color: inherit;
    letter-spacing: inherit;
}

button {
    cursor: pointer;
    border: 0;
    background: none;
    padding: 0;
}

button:disabled {
    cursor: default;
}

button:focus-visible, textarea:focus-visible, [tabindex]:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}

.icon {
    width: 16px;
    height: 16px;
    flex: none;
}

.sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
}

.pin {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: var(--pin);
    height: var(--pin);
    border-radius: 11px 11px 3px 11px;
    background: var(--accent);
    color: var(--accent-ink);
    font: 650 12px/1 var(--font);
    font-variant-numeric: tabular-nums;
}

.pin-small {
    --pin: 18px;
    border-radius: 9px 9px 2px 9px;
    font-size: 11px;
}

.pin-large {
    --pin: 40px;
    border-radius: 20px 20px 5px 20px;
}

.pin-large .icon {
    width: 20px;
    height: 20px;
}

.mark {
    position: fixed;
    border-radius: calc(4px * var(--round));
    outline: 2px solid var(--accent);
    outline-offset: 2px;
    background: var(--accent-wash);
    pointer-events: none;
}

.mark-active {
    outline-width: 3px;
}

.mark .pin {
    position: absolute;
    left: -20px;
    top: -20px;
    box-shadow: 0 0 0 2px var(--ring), var(--shadow-low);
}

.mark-tight .pin {
    left: 3px;
    top: 3px;
}

.mark-hover {
    outline: 2px dashed var(--accent-line);
    background: transparent;
}

.mark-name {
    position: absolute;
    left: -2px;
    top: calc(100% + 8px);
    max-width: 320px;
    overflow: hidden;
    padding: 4px 8px;
    border-radius: calc(6px * var(--round));
    background: var(--accent);
    color: var(--accent-ink);
    font: 500 12px/1.3 var(--font);
    white-space: nowrap;
    text-overflow: ellipsis;
    box-shadow: var(--shadow-low);
}

.mark-name-above {
    top: auto;
    bottom: calc(100% + 8px);
}

.btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 32px;
    padding: 0 12px;
    border-radius: calc(8px * var(--round));
    font: 500 13px/1 var(--font);
    white-space: nowrap;
    transition: background-color 0.12s, color 0.12s, box-shadow 0.12s;
}

.btn:disabled, .btn[aria-disabled='true'] {
    opacity: 0.45;
}

.btn[aria-disabled='true'] {
    cursor: default;
}

.btn[aria-busy='true'] {
    opacity: 1;
    cursor: progress;
}

.btn-primary {
    background: var(--accent);
    color: var(--accent-ink);
}

.btn-primary:not(:disabled):hover {
    background: color-mix(in srgb, var(--accent) 86%, #000);
}

.btn-quiet {
    color: var(--ink-2);
}

.btn-quiet:not(:disabled):hover {
    background: var(--raised);
    color: var(--ink);
}

.btn-line {
    box-shadow: inset 0 0 0 1px var(--line);
}

.btn-line:not(:disabled):hover {
    background: var(--raised);
}

.btn-danger {
    background: var(--danger);
    color: #ffffff;
}

.icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    flex: none;
    border-radius: calc(8px * var(--round));
    color: var(--ink-2);
}

.icon-btn:not(:disabled):hover {
    background: var(--raised);
    color: var(--ink);
}

.field {
    display: block;
    width: 100%;
    min-height: 64px;
    max-height: 220px;
    resize: none;
    padding: 9px 11px;
    border: 1px solid var(--line);
    border-radius: calc(8px * var(--round));
    background: var(--surface);
    color: var(--ink);
    font: 400 14px/1.45 var(--font);
    field-sizing: content;
}

.field::placeholder {
    color: var(--ink-2);
    opacity: 0.8;
}

.field:focus {
    border-color: var(--accent);
    outline: none;
    box-shadow: 0 0 0 3px var(--accent-wash);
}

.field[readonly] {
    background: var(--raised);
}

.launcher {
    position: fixed;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    width: 34px;
    padding: 12px 0;
    border-radius: calc(10px * var(--round)) 0 0 calc(10px * var(--round));
    background: var(--surface);
    color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--line), var(--shadow-low);
    font: 500 12px/1 var(--font);
    pointer-events: auto;
    touch-action: none;
    user-select: none;
}

.launcher:hover {
    color: var(--accent);
}

.launcher.floating {
    border-radius: calc(10px * var(--round));
}

.launcher.dragging {
    cursor: grabbing;
}

.launcher-text {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
}

.launcher .pin {
    position: absolute;
    top: -9px;
    left: -9px;
    box-shadow: 0 0 0 2px var(--ring);
}

.launcher-mark {
    color: var(--accent);
}

.bar-dock {
    position: fixed;
    left: 50%;
    bottom: 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    max-width: calc(100vw - 24px);
    transform: translateX(-50%);
    pointer-events: none;
    animation: rise 0.18s var(--ease);
}

.bar-dock.beside {
    left: calc((100vw - 432px) / 2);
}

.bar-hint {
    margin: 0;
    max-width: 100%;
    padding: 7px 12px;
    border-radius: calc(8px * var(--round));
    background: var(--surface);
    color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--line), var(--shadow-low);
    font: 400 13px/1.35 var(--font);
    text-align: center;
}

.bar-hint span {
    color: var(--ink-2);
}

.bar {
    position: relative;
    display: flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    padding: 6px;
    border-radius: calc(14px * var(--round));
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line), var(--shadow);
    pointer-events: auto;
    overflow: hidden;
}

.bar-split {
    flex: none;
    width: 1px;
    height: 24px;
    margin: 0 4px;
    background: var(--line);
}

.tool {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 40px;
    padding: 0 12px;
    border-radius: calc(9px * var(--round));
    color: var(--ink);
    font: 500 13px/1 var(--font);
    white-space: nowrap;
}

.tool:not(:disabled):hover {
    background: var(--raised);
}

.tool:disabled {
    opacity: 0.45;
}

.tool[aria-pressed='true'] {
    background: var(--accent-wash);
    color: var(--accent);
}

.tool-record .icon {
    color: #e5484d;
}

.tool-group {
    display: inline-flex;
    align-items: center;
    gap: 2px;
}

.tool-icon {
    width: 36px;
    height: 36px;
}

.tool-icon[aria-pressed='true'] {
    background: var(--accent-wash);
    color: var(--accent);
}

.sketch {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    pointer-events: none;
    touch-action: none;
}

.sketch[data-on='true'] {
    pointer-events: auto;
    cursor: crosshair;
}

.tray {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 2px;
}

.thumb {
    position: relative;
    flex: none;
    width: 52px;
    height: 36px;
    border-radius: calc(7px * var(--round));
    background: var(--raised);
    box-shadow: inset 0 0 0 1px var(--line);
    overflow: visible;
}

.thumb-image {
    position: absolute;
    inset: 0;
    border-radius: calc(7px * var(--round));
    background-repeat: no-repeat;
    background-color: var(--raised);
}

.thumb .pin {
    position: absolute;
    left: -3px;
    top: -3px;
    box-shadow: 0 0 0 2px var(--surface);
}

.thumb:hover .thumb-image {
    box-shadow: inset 0 0 0 2px var(--accent-line);
}

.thumb-video {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: auto;
    padding: 0 8px;
    color: var(--ink);
    font: 500 12px/1 var(--font);
    font-variant-numeric: tabular-nums;
}

.thumb-busy {
    position: absolute;
    right: 3px;
    bottom: 3px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 2px solid var(--accent-line);
    border-top-color: transparent;
    animation: spin 0.8s linear infinite;
}

.bar-send {
    height: 40px;
    padding: 0 14px;
    border-radius: calc(9px * var(--round));
    font-size: 13px;
}

.count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    border-radius: calc(10px * var(--round));
    background: color-mix(in srgb, var(--accent-ink) 22%, transparent);
    font: 600 12px/1 var(--font);
    font-variant-numeric: tabular-nums;
}

.bar-progress {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 3px;
    background: var(--accent);
    transition: width 0.2s linear;
}

.rec {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    height: 40px;
    padding: 0 8px 0 12px;
    font: 500 13px/1 var(--font);
    font-variant-numeric: tabular-nums;
}

.rec-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #e5484d;
    animation: pulse 1.2s ease-in-out infinite;
}

.rec-time span {
    color: var(--ink-2);
}

.bubble {
    position: fixed;
    width: 320px;
    max-width: calc(100vw - 24px);
    padding: 12px;
    border-radius: calc(12px * var(--round));
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line), var(--shadow);
    pointer-events: auto;
    animation: pop 0.14s var(--ease);
}

.bubble-head {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    margin-bottom: 10px;
}

.bubble-name {
    min-width: 0;
    overflow: hidden;
    font: 600 14px/1.3 var(--font);
    white-space: nowrap;
    text-overflow: ellipsis;
}

.bubble-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 10px;
}

.panel {
    position: fixed;
    top: 12px;
    right: 12px;
    bottom: 12px;
    display: flex;
    flex-direction: column;
    width: 400px;
    max-width: calc(100vw - 24px);
    border-radius: calc(16px * var(--round));
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line), var(--shadow);
    pointer-events: auto;
    animation: slide 0.22s var(--ease);
    overflow: hidden;
}

.panel-head {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 18px 16px 14px 20px;
    border-bottom: 1px solid var(--line);
}

.panel-title {
    margin: 0;
    font: 600 17px/1.3 var(--font);
}

.panel-from {
    margin: 2px 0 0;
    color: var(--ink-2);
    font-size: 13px;
}

.panel-head .icon-btn {
    margin-left: auto;
}

.panel-heading {
    flex: 1;
    min-width: 0;
}

.wizard-steps {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 12px;
}

.wizard-count {
    margin: 0;
    color: var(--ink-2);
    font: 500 12px/1.3 var(--font);
    font-variant-numeric: tabular-nums;
}

.wizard-dots {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 5px;
    margin: 0;
    padding: 0;
    list-style: none;
}

.wizard-dot {
    width: 6px;
    height: 6px;
    border-radius: 3px;
    background: var(--line);
    transition: width 0.18s var(--ease), background-color 0.18s;
}

.wizard-dot.is-done {
    background: var(--ink-2);
}

.wizard-dot.is-current {
    width: 18px;
    background: var(--accent);
}

.step {
    padding: 16px 0 0;
    animation: step-in 0.18s var(--ease);
}

.step-title {
    margin: 0 0 10px;
    font: 600 14px/1.3 var(--font);
}

.step .spot-shot.step-shot {
    height: auto;
    aspect-ratio: 4 / 3;
    max-height: 44vh;
    margin-bottom: 12px;
}

.annotate {
    position: relative;
    margin-bottom: 12px;
}

.annotate-shot {
    display: block;
    width: 100%;
    height: auto;
    max-height: 44vh;
    border-radius: calc(8px * var(--round));
    background: var(--raised);
    box-shadow: inset 0 0 0 1px var(--line);
    touch-action: auto;
    user-select: none;
}

.annotate-shot[data-on='true'] {
    cursor: crosshair;
    touch-action: none;
    box-shadow: inset 0 0 0 2px var(--accent-line);
}

.annotate > .thumb-busy {
    top: 8px;
    right: 8px;
    bottom: auto;
}

.mark-halo,
.mark-line {
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
}

.mark-halo {
    stroke: rgb(255 255 255 / 0.85);
}

.mark-line {
    stroke: var(--accent);
}

.annotate-tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    margin-top: 8px;
}

.annotate-tools .tool {
    height: 34px;
    padding: 0 10px;
    color: var(--ink-2);
}

.annotate-done {
    margin-left: auto;
    min-height: 34px;
    padding: 0 14px;
}

.step-video {
    display: block;
    width: 100%;
    max-height: 44vh;
    aspect-ratio: 16 / 10;
    margin-bottom: 12px;
    border-radius: calc(8px * var(--round));
    background: #000;
    object-fit: contain;
}

.step-video-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
}

.step-video-empty .icon {
    width: 28px;
    height: 28px;
}

.video-tile-small {
    width: 32px;
    height: 24px;
    border-radius: calc(6px * var(--round));
}

.overview {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
}

.overview-row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 8px 10px 8px 8px;
    border-radius: calc(10px * var(--round));
    box-shadow: inset 0 0 0 1px var(--line);
    text-align: left;
    transition: background-color 0.12s;
}

.overview-row:hover:not(:disabled) {
    background: var(--raised);
}

.overview-row:disabled {
    opacity: 0.6;
}

.overview-row > .icon {
    color: var(--ink-2);
}

.overview-media {
    position: relative;
    flex: none;
}

.overview-media .pin {
    position: absolute;
    top: -5px;
    left: -5px;
}

.overview-shot {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 44px;
    border-radius: calc(6px * var(--round));
    background-color: var(--raised);
    background-repeat: no-repeat;
    box-shadow: inset 0 0 0 1px var(--line);
}

.overview-video {
    gap: 3px;
    background: var(--ink);
    color: var(--surface);
    font: 600 11px/1 var(--font);
    font-variant-numeric: tabular-nums;
}

.overview-video .icon {
    width: 12px;
    height: 12px;
}

.overview-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.overview-name {
    overflow: hidden;
    font: 600 13px/1.3 var(--font);
    white-space: nowrap;
    text-overflow: ellipsis;
}

.overview-note {
    display: -webkit-box;
    overflow: hidden;
    color: var(--ink);
    font-size: 12px;
    line-height: 1.4;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
}

.overview-note.is-empty {
    color: var(--ink-2);
    font-style: italic;
}

.panel-body {
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 4px 20px 20px;
}

.spots {
    margin: 0;
    padding: 0;
    list-style: none;
}

.spot {
    padding: 16px 0;
    border-bottom: 1px solid var(--line);
}

.spot-head {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    margin-bottom: 10px;
}

.spot-title {
    flex: 1;
    min-width: 0;
}

.spot-name {
    margin: 1px 0 0;
    overflow: hidden;
    font: 600 14px/1.3 var(--font);
    white-space: nowrap;
    text-overflow: ellipsis;
}

.spot-page {
    margin: 2px 0 0;
    overflow: hidden;
    color: var(--ink-2);
    font-size: 12px;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.spot-head .icon-btn {
    margin: -6px -6px 0 0;
}

.spot-shot {
    position: relative;
    display: block;
    width: 100%;
    height: 136px;
    margin-bottom: 10px;
    border-radius: calc(8px * var(--round));
    background-color: var(--raised);
    background-repeat: no-repeat;
    box-shadow: inset 0 0 0 1px var(--line);
}

.spot-shot-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: var(--ink-2);
    font-size: 12px;
}

.spot-video {
    display: flex;
    align-items: center;
    gap: 12px;
}

.video-tile {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 44px;
    flex: none;
    border-radius: calc(8px * var(--round));
    background: var(--ink);
    color: var(--surface);
}

.more {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 12px 0 4px;
}

.more .btn {
    padding: 0 10px;
}

.empty {
    padding: 28px 0 12px;
}

.empty-title {
    margin: 0 0 4px;
    font: 600 15px/1.3 var(--font);
}

.empty-text {
    margin: 0 0 14px;
    color: var(--ink-2);
}

.remark {
    padding-top: 16px;
}

.remark-label {
    display: block;
    margin-bottom: 6px;
    font: 600 13px/1.3 var(--font);
}

.remark-label span {
    color: var(--ink-2);
    font-weight: 400;
}

.panel-foot {
    padding: 14px 20px 16px;
    border-top: 1px solid var(--line);
    background: var(--surface);
}

.panel-note {
    margin: 0 0 10px;
    color: var(--ink-2);
    font-size: 13px;
}

.panel-error {
    margin: 0 0 10px;
    padding: 8px 10px;
    border-radius: calc(8px * var(--round));
    background: var(--danger-wash);
    color: var(--danger);
    font-size: 13px;
}

.panel-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
}

.panel-actions .btn-primary {
    min-width: 120px;
    min-height: 38px;
}

.panel-actions-end {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.panel-actions-end .btn-primary {
    min-width: 104px;
}

.progress {
    height: 4px;
    margin: 0 0 12px;
    border-radius: calc(2px * var(--round));
    background: var(--raised);
    overflow: hidden;
}

.progress span {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 0.2s linear;
}

.confirm-text {
    margin: 0 0 10px;
    font-size: 13px;
}

.confirm-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
}

.panel-sent {
    top: auto;
    bottom: 20px;
}

.sent {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 6px;
    padding: 24px 24px 22px;
}

.sent-title {
    margin: 12px 0 0;
    font: 600 17px/1.3 var(--font);
}

.sent-text {
    margin: 0 0 14px;
    color: var(--ink-2);
}

.toasts {
    position: fixed;
    top: 16px;
    left: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    width: min(440px, calc(100vw - 24px));
    transform: translateX(-50%);
    pointer-events: none;
}

.toast {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 10px 14px;
    border-radius: calc(10px * var(--round));
    background: var(--surface);
    box-shadow: inset 0 0 0 1px var(--line), var(--shadow);
    font-size: 13px;
    animation: drop 0.18s var(--ease);
}

.toast::before {
    content: '';
    flex: none;
    width: 8px;
    height: 8px;
    margin-top: 5px;
    border-radius: 50%;
    background: var(--accent);
}

.toast-error::before {
    background: var(--danger);
}

@keyframes rise {
    from { opacity: 0; transform: translate(-50%, 8px); }
    to { opacity: 1; transform: translate(-50%, 0); }
}

@keyframes slide {
    from { opacity: 0; transform: translateX(24px); }
    to { opacity: 1; transform: translateX(0); }
}

@keyframes pop {
    from { opacity: 0; transform: scale(0.97); }
    to { opacity: 1; transform: scale(1); }
}

@keyframes step-in {
    from { opacity: 0; transform: translateX(10px); }
    to { opacity: 1; transform: translateX(0); }
}

@keyframes drop {
    from { opacity: 0; transform: translateY(-6px); }
    to { opacity: 1; transform: translateY(0); }
}

@keyframes spin {
    to { transform: rotate(360deg); }
}

@keyframes pulse {
    50% { opacity: 0.35; }
}

@media (max-width: 960px) {
    .bar-dock.beside {
        display: none;
    }
}

@media (max-width: 560px) {
    .bar-dock {
        left: 8px;
        right: 8px;
        bottom: calc(8px + env(safe-area-inset-bottom, 0px));
        max-width: none;
        transform: none;
    }

    .bar {
        width: 100%;
        gap: 2px;
        padding: 4px;
    }

    .bar-split {
        margin: 0 2px;
    }

    .tool {
        justify-content: center;
        min-width: 40px;
        padding: 0 10px;
    }

    .tool-label {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }

    .tray {
        flex: 1 1 auto;
        min-width: 56px;
    }

    .bar-send {
        flex: none;
        margin-left: auto;
        padding: 0 12px;
    }

    .bar-hint {
        font-size: 12px;
    }

    .panel {
        inset: 0;
        width: 100%;
        max-width: none;
        border-radius: 0;
        box-shadow: none;
        animation-name: sheet;
    }

    .panel-head {
        padding-top: calc(16px + env(safe-area-inset-top, 0px));
    }

    .panel-foot {
        padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
    }

    .panel-sent {
        inset: auto 8px calc(8px + env(safe-area-inset-bottom, 0px)) 8px;
        width: auto;
        border-radius: calc(16px * var(--round));
        box-shadow: inset 0 0 0 1px var(--line), var(--shadow);
    }

    .bubble {
        width: calc(100vw - 16px);
        max-width: 360px;
    }

    .toasts {
        top: calc(8px + env(safe-area-inset-top, 0px));
        width: calc(100vw - 16px);
    }
}

@media (pointer: coarse) {
    .field {
        font-size: 16px;
    }

    .icon-btn {
        width: 40px;
        height: 40px;
    }
}

@keyframes sheet {
    from { transform: translateY(16px); opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
    .bar-dock, .bubble, .panel, .toast, .step {
        animation: none;
    }

    .wizard-dot, .overview-row {
        transition: none;
    }

    .thumb-busy, .rec-dot {
        animation: none;
    }

    .btn, .bar-progress, .progress span {
        transition: none;
    }
}
`;
