const DRAG_FROM = 4;

const SWALLOW_MS = 80;

/** How much of its speed a glide keeps each millisecond after the mouse lets go: about a third of a second to stop. */
const FRICTION = 0.995;

/** Slower than this, in pixels a millisecond, a release just stops: a careful drag lands where it was let go. */
const GLIDE_FROM = 0.1;

/**
 * Lets a mouse drag a row sideways, as a finger does, and lets it go on gliding after the release the
 * way a flicked list does: without that, a row dragged with a mouse stops dead the instant it is let
 * go, which reads as stuck. The row's snap is held off while it glides and comes back at the end, so
 * it settles on a card.
 */
export function dragScroll(scroller: HTMLElement): () => void
{
    let drag: { id: number; x: number; left: number; moved: boolean; at: number; speed: number } | null = null;
    let swallowUntil = 0;
    let glide = 0;

    const settle = () =>
    {
        cancelAnimationFrame(glide);
        glide = 0;
        delete scroller.dataset.dragging;
    };

    const coast = (speed: number) =>
    {
        let last = performance.now();
        let left = speed;
        const step = (now: number) =>
        {
            const spent = Math.max(1, now - last);
            last = now;
            const before = scroller.scrollLeft;
            scroller.scrollLeft = before - left * spent;
            left *= FRICTION ** spent;

            // It stops when it has slowed to nothing or met an end of the row.
            if (Math.abs(left) < 0.02 || scroller.scrollLeft === before)
            {
                settle();
                return;
            }
            glide = requestAnimationFrame(step);
        };
        glide = requestAnimationFrame(step);
    };

    const capture = (id: number) =>
    {
        try
        {
            scroller.setPointerCapture?.(id);
            return true;
        }
        catch
        {
            return false;
        }
    };

    const press = (event: PointerEvent) =>
    {
        if (event.pointerType !== 'mouse' || event.button !== 0 || scroller.scrollWidth - scroller.clientWidth <= 1)
        {
            return;
        }
        settle();
        drag = { id: event.pointerId, x: event.clientX, left: scroller.scrollLeft, moved: false, at: performance.now(), speed: 0 };
    };

    const slide = (event: PointerEvent) =>
    {
        if (drag === null || event.pointerId !== drag.id)
        {
            return;
        }

        // An item of the row being carried to another place (reorder-row.ts) moves, not the row.
        if (scroller.dataset.reordering !== undefined)
        {
            drag = null;
            return;
        }

        const dx = event.clientX - drag.x;

        if (!drag.moved)
        {
            if (Math.abs(dx) < DRAG_FROM)
            {
                return;
            }
            drag.moved = true;
            scroller.dataset.dragging = 'true';
            capture(event.pointerId);
        }

        const now = performance.now();
        const before = scroller.scrollLeft;

        scroller.scrollLeft = drag.left - dx;
        // The speed of the last few moves, smoothed, is what the glide starts from.
        drag.speed = drag.speed * 0.6 + ((before - scroller.scrollLeft) / Math.max(1, now - drag.at)) * 0.4;
        drag.at = now;
    };

    const release = (event: PointerEvent) =>
    {
        if (drag === null || event.pointerId !== drag.id)
        {
            return;
        }

        const { moved, speed, at } = drag;

        drag = null;

        if (!moved)
        {
            return;
        }

        swallowUntil = performance.now() + SWALLOW_MS;

        const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

        // A mouse held still before letting go has no speed left to glide on.
        if (still || performance.now() - at > 60 || Math.abs(speed) < GLIDE_FROM)
        {
            settle();
            return;
        }
        coast(speed);
    };

    const swallow = (event: Event) =>
    {
        if (performance.now() < swallowUntil)
        {
            event.preventDefault();
            event.stopPropagation();
        }
    };

    const still = (event: Event) =>
    {
        if (drag !== null)
        {
            event.preventDefault();
        }
    };

    scroller.addEventListener('pointerdown', press);
    scroller.addEventListener('pointermove', slide);
    scroller.addEventListener('pointerup', release);
    scroller.addEventListener('pointercancel', release);
    scroller.addEventListener('click', swallow, true);
    scroller.addEventListener('dragstart', still);

    return () =>
    {
        scroller.removeEventListener('pointerdown', press);
        scroller.removeEventListener('pointermove', slide);
        scroller.removeEventListener('pointerup', release);
        scroller.removeEventListener('pointercancel', release);
        scroller.removeEventListener('click', swallow, true);
        scroller.removeEventListener('dragstart', still);
        settle();
    };
}
