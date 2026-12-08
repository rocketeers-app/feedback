import { useEffect, useRef } from 'react';
import { init, type FeedbackInstance, type FeedbackOptions, type FeedbackUser } from './index.js';

export type {
    FeedbackAppearance,
    FeedbackColors,
    FeedbackContext,
    FeedbackError,
    FeedbackInstance,
    FeedbackOptions,
    FeedbackResult,
    FeedbackUser,
    Messages,
} from './index.js';

export interface FeedbackProps extends Omit<FeedbackOptions, 'key' | 'user'> {
    publicKey: string;
    user: FeedbackUser | null;
}

/**
 * Renders nothing itself: it starts the widget on mount, restarts it when an option changes, follows the user as they
 * sign in or out and the theme as it switches, and takes the widget away on unmount. Callbacks and the context are
 * read when used, so passing new functions or a new object on every render does not restart it.
 */
export function Feedback({ publicKey, user, ...options }: FeedbackProps): null {
    const instance = useRef<FeedbackInstance | null>(null);
    const latest = useRef({ user, options });
    const messages = JSON.stringify(options.messages ?? null);
    const appearance = JSON.stringify(options.appearance ?? null);

    latest.current = { user, options };

    useEffect(() => {
        const started = init({
            ...latest.current.options,
            key: publicKey,
            user: latest.current.user,
            context: () => {
                const context = latest.current.options.context;

                return (typeof context === 'function' ? context() : context) ?? {};
            },
            onSubmitted: (result) => latest.current.options.onSubmitted?.(result),
            onError: (error) => latest.current.options.onError?.(error),
        });

        instance.current = started;

        return () => {
            started.destroy();
            instance.current = null;
        };
    }, [
        publicKey,
        options.endpoint,
        options.locale,
        options.accent,
        options.screenshot,
        options.video,
        options.persist,
        options.shortcut,
        options.position?.right,
        options.position?.bottom,
        messages,
        appearance,
    ]);

    useEffect(() => {
        instance.current?.setUser(user);
    }, [user?.identifier, user?.label]);

    useEffect(() => {
        instance.current?.setTheme(options.theme ?? 'auto');
    }, [options.theme]);

    return null;
}
