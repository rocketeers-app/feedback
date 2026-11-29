/** Object URLs for the images of a draft, made once per blob and revoked once nothing shows them any more. */
export class Previews {
    private readonly urls = new Map<string, { blob: Blob; url: string }>();

    private seen = new Set<string>();

    url(key: string, blob: Blob | null): string | null {
        if (!blob || typeof URL.createObjectURL !== 'function') {
            return null;
        }

        const known = this.urls.get(key);

        this.seen.add(key);

        if (known?.blob === blob) {
            return known.url;
        }

        if (known) {
            URL.revokeObjectURL(known.url);
        }

        const url = URL.createObjectURL(blob);

        this.urls.set(key, { blob, url });

        return url;
    }

    /** Revokes what the last render did not ask for. Called after every render. */
    sweep(): void {
        for (const [key, { url }] of this.urls) {
            if (!this.seen.has(key)) {
                URL.revokeObjectURL(url);
                this.urls.delete(key);
            }
        }

        this.seen = new Set();
    }

    clear(): void {
        this.urls.forEach(({ url }) => URL.revokeObjectURL(url));
        this.urls.clear();
        this.seen = new Set();
    }
}
