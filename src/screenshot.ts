const LARGE_PAGE = 4_000_000;

const BADGE: Record<string, string> = {
    position: 'absolute',
    'z-index': '2147483647',
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    'box-sizing': 'border-box',
    'min-width': '24px',
    height: '24px',
    margin: '0',
    padding: '0 7px',
    'border-radius': '9999px',
    color: '#ffffff',
    font: '600 13px/1 ui-sans-serif,system-ui,sans-serif',
    'box-shadow': '0 0 0 3px #ffffff',
    'pointer-events': 'none',
};

const pageBackground = (): string => {
    const transparent = (color: string) =>
        color === '' || color === 'transparent' || color === 'rgba(0, 0, 0, 0)';
    const body = getComputedStyle(document.body).backgroundColor;
    const html = getComputedStyle(document.documentElement).backgroundColor;

    return !transparent(body) ? body : !transparent(html) ? html : '#ffffff';
};

const badgeOn = (element: Element, number: number, accent: string): HTMLElement => {
    const rect = element.getBoundingClientRect();
    const badge = document.createElement('div');

    badge.textContent = String(number);
    Object.entries(BADGE).forEach(([property, value]) =>
        badge.style.setProperty(property, value),
    );
    badge.style.setProperty('background', accent);
    badge.style.setProperty('left', `${rect.right + window.scrollX - 12}px`);
    badge.style.setProperty('top', `${rect.top + window.scrollY - 12}px`);

    return document.body.appendChild(badge);
};

const XML_NAME = /^[A-Za-z_][\w.-]*$/;

/**
 * Takes the attributes off a copied node that XML cannot carry, such as `wire:navigate`, `x-on:click` and `@click`.
 * The copy of the page is drawn as an SVG image, and one such name makes the whole image come out empty. They only
 * mean something to scripts, which do not run in the image, so the picture is the same without them.
 */
export function dropUnnameable(node: Node): void {
    if (!(node instanceof Element)) {
        return;
    }

    for (const attribute of Array.from(node.attributes)) {
        if (attribute.namespaceURI === null && !XML_NAME.test(attribute.name)) {
            node.removeAttribute(attribute.name);
        }
    }
}

/**
 * An image of the whole page with the elements outlined, and numbered when there are several, without the widget
 * itself. Null when the page could not be drawn, so feedback is never held back by a screenshot.
 */
export async function screenshotOf(
    elements: Element[],
    host: Element,
    accent: string,
): Promise<File | null> {
    const marked = elements
        .filter(
            (element): element is HTMLElement | SVGElement =>
                element instanceof HTMLElement || element instanceof SVGElement,
        )
        .map((element) => ({
            element,
            outline: element.style.getPropertyValue('outline'),
            offset: element.style.getPropertyValue('outline-offset'),
        }));
    const badges: HTMLElement[] = [];

    try {
        const { domToBlob } = await import('modern-screenshot');
        const page = document.documentElement;
        const width = Math.max(page.scrollWidth, page.clientWidth);
        const height = Math.max(page.scrollHeight, page.clientHeight);

        marked.forEach(({ element }) => {
            element.style.setProperty('outline', `3px solid ${accent}`, 'important');
            element.style.setProperty('outline-offset', '2px', 'important');
        });

        if (elements.length > 1) {
            elements.forEach((element, index) => {
                if (element.isConnected) {
                    badges.push(badgeOn(element, index + 1, accent));
                }
            });
        }

        const blob = await domToBlob(page, {
            type: 'image/jpeg',
            quality: 0.85,
            width,
            height,
            scale:
                width * height > LARGE_PAGE
                    ? 1
                    : Math.min(window.devicePixelRatio || 1, 2),
            backgroundColor: pageBackground(),
            filter: (node) => node !== host,
            onCloneEachNode: dropUnnameable,
        });

        return blob ? new File([blob], 'page.jpg', { type: 'image/jpeg' }) : null;
    } catch {
        return null;
    } finally {
        badges.forEach((badge) => badge.remove());
        marked.forEach(({ element, outline, offset }) => {
            element.style.setProperty('outline', outline);
            element.style.setProperty('outline-offset', offset);
        });
    }
}
