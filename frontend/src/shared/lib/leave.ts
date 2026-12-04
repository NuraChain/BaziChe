/** How long an item takes to fade from a list, and the others to slide into the room it left. */
export const FADE_MS = 200;
export const GLIDE_MS = 260;

const EASE = 'cubic-bezier(0.22, 0.61, 0.36, 1)';

/**
 * An item fading and shrinking away before it is taken out of its list. It stays invisible until it is
 * taken out. Resolves when it has gone, or at once for whoever asked for less motion; a tab that holds
 * animations back does not hold the item.
 */
export async function fadeAway(item: HTMLElement, still: boolean): Promise<void>
{
    item.style.pointerEvents = 'none';

    if (still || typeof item.animate !== 'function')
    {
        return;
    }

    const fade = item.animate(
        [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.9)' }],
        { duration: FADE_MS, easing: EASE, fill: 'forwards' }
    );

    await Promise.race([
        fade.finished.catch(() => undefined),
        new Promise((done) => setTimeout(done, FADE_MS + 100))
    ]);
}

/** Where each item stands now, to slide them from after the list changes. */
export const standing = (items: readonly HTMLElement[]) => new Map(items.map((one) => [one, one.getBoundingClientRect()] as const));

/**
 * The items that are still there slide from where they stood to where the changed list has put them,
 * in a row or in a grid alike, rather than jumping into the room one left.
 */
export function slideFrom(before: ReadonlyMap<HTMLElement, DOMRect>, still: boolean)
{
    if (still)
    {
        return;
    }

    for (const [one, was] of before)
    {
        if (!one.isConnected || typeof one.animate !== 'function')
        {
            continue;
        }

        const now = one.getBoundingClientRect();
        const x = was.left - now.left;
        const y = was.top - now.top;

        if (Math.abs(x) > 1 || Math.abs(y) > 1)
        {
            one.animate([{ transform: `translate(${ x }px, ${ y }px)` }, { transform: 'none' }], { duration: GLIDE_MS, easing: EASE });
        }
    }
}
