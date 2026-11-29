type Method = 'pushState' | 'replaceState';

const METHODS: readonly Method[] = ['pushState', 'replaceState'];

/**
 * Calls back whenever the address changes while the page stays: back and forward, a change of the hash, and the
 * pushState and replaceState a single-page app navigates with, which fire no event of their own and are therefore
 * wrapped. Gives back how to stop; a wrapper that something else has wrapped in turn is left in place, doing nothing.
 */
export function onNavigate(callback: () => void): () => void {
    let last = window.location.href;
    let watching = true;

    const check = (): void => {
        const now = window.location.href;

        if (watching && now !== last) {
            last = now;
            callback();
        }
    };

    const restores = METHODS.map((method) => {
        const native = window.history[method];
        const wrapped: History[Method] = function (this: History, ...parameters) {
            native.apply(this, parameters);
            check();
        };

        window.history[method] = wrapped;

        return (): void => {
            if (window.history[method] === wrapped) {
                window.history[method] = native;
            }
        };
    });

    window.addEventListener('popstate', check);
    window.addEventListener('hashchange', check);

    return (): void => {
        watching = false;
        restores.forEach((restore) => restore());
        window.removeEventListener('popstate', check);
        window.removeEventListener('hashchange', check);
    };
}
