import type { Toast } from '../controller.js';

/** Short messages at the top about things that happened outside of the panel, which go away by themselves. */
export function Toasts({ toasts }: { toasts: Toast[] }) {
    return (
        <div class="toasts" role="status" aria-live="polite">
            {toasts.map((toast) => (
                <div key={toast.id} class={`toast toast-${toast.kind}`}>
                    {toast.text}
                </div>
            ))}
        </div>
    );
}
