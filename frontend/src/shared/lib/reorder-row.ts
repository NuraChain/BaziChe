import { createLongPress } from './press.ts';
import { moved } from './reorder.ts';

/** How long a press is held still before the item comes up to be carried: shorter, and a tap would. */
const HOLD_MS = 300;

/** How far a pointer may wander while held before it is taken as a scroll instead. */
const HOLD_SLOP = 8;

/** How close to an end of the row a carried item makes it scroll, and how fast, in pixels a frame. */
const EDGE = 40;
const EDGE_STEP = 8;

const EASE = 'cubic-bezier(0.22, 0.61, 0.36, 1)';
const SETTLE_MS = 160;

export interface RowReorder
{
    /** What marks one item of the row. */
    selector: string;
    keyOf: (item: HTMLElement) => string;
    order: () => readonly string[];
    /** The new order, while the item is still being carried: the row is drawn again in it at once. */
    onReorder: (order: string[]) => void;
    /** Which item is up, or null once it is put down. */
    onLift: (key: string | null) => void;
    rtl: () => boolean;
    still: () => boolean;
}

/**
 * Lets the items of a sideways row be put in another order by hand, with no library: held still for a
 * moment, by a finger or a mouse, an item comes up and follows the pointer, the others make way as it
 * passes them, and the row scrolls when it is carried to an end. A press that moves at once is left to
 * scroll the row, and a tap is still a tap.
 */
export function reorderRow(row: HTMLElement, options: RowReorder): () => void
{
    let pointer = -1;
    let key = '';
    let lifted: HTMLElement | null = null;
    /** Where the pointer holds the item, from its left edge, and how far it is drawn from its place. */
    let grab = 0;
    let shift = 0;
    let x = 0;
    let frame = 0;
    let swallowUntil = 0;

    const items = () => [...row.querySelectorAll<HTMLElement>(options.selector)];
    const itemOf = (wanted: string) => items().find((one) => options.keyOf(one) === wanted) ?? null;

    /** The carried item, drawn under the pointer wherever the row has put it. */
    const place = () =>
    {
        const now = itemOf(key);

        if (now === null)
        {
            return;
        }
        if (now !== lifted)
        {
            lifted = now;
            shift = 0;
        }

        const natural = now.getBoundingClientRect().left - shift;

        shift = x - grab - natural;
        now.style.transform = `translateX(${ shift }px)`;
    };

    /** The others slide from where they stood to where the new order puts them, rather than jumping. */
    const slide = (before: Map<HTMLElement, number>) =>
    {
        if (options.still())
        {
            return;
        }
        for (const [one, left] of before)
        {
            const by = left - one.getBoundingClientRect().left;

            if (one !== lifted && Math.abs(by) > 1)
            {
                one.animate([{ transform: `translateX(${ by }px)` }, { transform: 'none' }], { duration: SETTLE_MS, easing: EASE });
            }
        }
    };

    /** The place the pointer has reached: past the middle of each item it has gone by. */
    const aim = () =>
    {
        if (lifted === null)
        {
            return;
        }

        const order = options.order();
        const from = order.indexOf(key);
        const to = items()
            .filter((one) => one !== lifted)
            .filter((one) =>
            {
                const box = one.getBoundingClientRect();
                const middle = box.left + box.width / 2;

                return options.rtl() ? middle > x : middle < x;
            }).length;

        if (from < 0 || from === to)
        {
            return;
        }

        const before = new Map(items().map((one) => [one, one.getBoundingClientRect().left] as const));

        options.onReorder(moved(order, from, to));
        // The row is drawn in the new order before the next paint, so this lands before anything shows.
        requestAnimationFrame(() =>
        {
            place();
            slide(before);
        });
    };

    /** Carried to an end of the row, the row scrolls, for as long as the item is held there. */
    const edge = () =>
    {
        frame = 0;

        if (lifted === null)
        {
            return;
        }

        const box = row.getBoundingClientRect();
        const step = x < box.left + EDGE ? -EDGE_STEP : (x > box.right - EDGE ? EDGE_STEP : 0);

        if (step !== 0)
        {
            const before = row.scrollLeft;

            row.scrollLeft += step;

            if (row.scrollLeft !== before)
            {
                place();
                aim();
            }
        }
        frame = requestAnimationFrame(edge);
    };

    const lift = () =>
    {
        lifted = itemOf(key);

        if (lifted === null)
        {
            return;
        }

        grab = x - lifted.getBoundingClientRect().left;
        shift = 0;
        // Read by the drag scroll, which leaves the row alone while an item is carried.
        row.dataset.reordering = 'true';
        try
        {
            row.setPointerCapture?.(pointer);
        }
        catch
        {
            // A pointer already gone: the release that follows puts the item down.
        }
        options.onLift(key);
        frame = requestAnimationFrame(edge);
    };

    const press = createLongPress({ delay: HOLD_MS, slop: HOLD_SLOP, onPress: lift });

    const down = (event: PointerEvent) =>
    {
        const item = event.target instanceof Element ? event.target.closest<HTMLElement>(options.selector) : null;

        if (item === null || !row.contains(item) || !event.isPrimary || event.button !== 0)
        {
            return;
        }

        pointer = event.pointerId;
        key = options.keyOf(item);
        x = event.clientX;
        press.start(event.clientX, event.clientY);
    };

    const move = (event: PointerEvent) =>
    {
        if (event.pointerId !== pointer)
        {
            return;
        }

        x = event.clientX;

        if (lifted === null)
        {
            press.move(event.clientX, event.clientY);
            return;
        }

        event.preventDefault();
        place();
        aim();
    };

    const up = (event: PointerEvent) =>
    {
        if (event.pointerId !== pointer)
        {
            return;
        }

        press.cancel();
        pointer = -1;

        if (lifted === null)
        {
            return;
        }

        const item = lifted;
        const from = shift;

        cancelAnimationFrame(frame);
        frame = 0;
        lifted = null;
        shift = 0;
        item.style.transform = '';

        if (!options.still() && Math.abs(from) > 1)
        {
            item.animate([{ transform: `translateX(${ from }px)` }, { transform: 'none' }], { duration: SETTLE_MS, easing: EASE });
        }

        delete row.dataset.reordering;
        // The release is not a choice of the item it lands on.
        swallowUntil = performance.now() + 400;
        options.onLift(null);
    };

    // A finger carrying an item must not pan the row under it as well.
    const hold = (event: TouchEvent) =>
    {
        if (lifted !== null && event.cancelable)
        {
            event.preventDefault();
        }
    };

    // A long press opens no menu over an item that is about to be carried.
    const menu = (event: Event) =>
    {
        if (pointer !== -1)
        {
            event.preventDefault();
        }
    };

    const swallow = (event: MouseEvent) =>
    {
        if (performance.now() < swallowUntil)
        {
            swallowUntil = 0;
            event.preventDefault();
            event.stopPropagation();
        }
    };

    row.addEventListener('pointerdown', down);
    row.addEventListener('pointermove', move);
    row.addEventListener('pointerup', up);
    row.addEventListener('pointercancel', up);
    row.addEventListener('touchmove', hold, { passive: false });
    row.addEventListener('contextmenu', menu);
    row.addEventListener('click', swallow, true);

    return () =>
    {
        press.cancel();
        cancelAnimationFrame(frame);
        row.removeEventListener('pointerdown', down);
        row.removeEventListener('pointermove', move);
        row.removeEventListener('pointerup', up);
        row.removeEventListener('pointercancel', up);
        row.removeEventListener('touchmove', hold);
        row.removeEventListener('contextmenu', menu);
        row.removeEventListener('click', swallow, true);
    };
}
