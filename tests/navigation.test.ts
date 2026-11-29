import { afterEach, describe, expect, it, vi } from 'vitest';
import { onNavigate } from '../src/navigation';

let stop: (() => void) | null = null;

afterEach(() => {
    stop?.();
    stop = null;
    window.history.replaceState(null, '', '/');
});

describe('onNavigate', () => {
    it('notices an app going to another page with pushState', () => {
        const navigated = vi.fn();

        stop = onNavigate(navigated);
        window.history.pushState({ page: 2 }, '', '/orders');

        expect(window.location.pathname).toBe('/orders');
        expect(navigated).toHaveBeenCalledTimes(1);

        window.history.pushState(null, '', '/orders/42?tab=invoice');
        expect(navigated).toHaveBeenCalledTimes(2);
    });

    it('notices replaceState to another address, but not one that only keeps state', () => {
        const navigated = vi.fn();

        stop = onNavigate(navigated);
        window.history.replaceState({ scroll: 120 }, '', window.location.href);
        expect(navigated).not.toHaveBeenCalled();

        window.history.replaceState(null, '', '/customers');
        expect(navigated).toHaveBeenCalledTimes(1);
    });

    it('notices back, forward and a change of the hash once the address differs', () => {
        const navigated = vi.fn();

        stop = onNavigate(navigated);
        window.dispatchEvent(new Event('popstate'));
        expect(navigated).not.toHaveBeenCalled();

        window.location.hash = '#details';
        window.dispatchEvent(new Event('hashchange'));
        expect(navigated).toHaveBeenCalledTimes(1);
    });

    it('puts the history back the way it found it', () => {
        const { pushState, replaceState } = window.history;
        const navigated = vi.fn();

        stop = onNavigate(navigated);
        expect(window.history.pushState).not.toBe(pushState);

        stop();
        stop = null;

        expect(window.history.pushState).toBe(pushState);
        expect(window.history.replaceState).toBe(replaceState);

        window.history.pushState(null, '', '/after');
        expect(navigated).not.toHaveBeenCalled();
    });

    it('stays out of the way of something that wrapped the history after it', () => {
        const navigated = vi.fn();
        const ours = onNavigate(navigated);
        const wrapped = window.history.pushState;
        const calls: unknown[] = [];

        window.history.pushState = function (this: History, ...parameters) {
            calls.push(parameters[2]);
            wrapped.apply(this, parameters);
        };

        const theirs = window.history.pushState;

        ours();
        expect(window.history.pushState).toBe(theirs);

        window.history.pushState(null, '', '/later');

        expect(calls).toEqual(['/later']);
        expect(window.location.pathname).toBe('/later');
        expect(navigated).not.toHaveBeenCalled();

        window.history.pushState = wrapped;
        stop = null;
    });
});
