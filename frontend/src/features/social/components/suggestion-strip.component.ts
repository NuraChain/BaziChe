import { createMemo, createSignal, h, For, onMount, Show, componentScope } from 'azerothjs';

import Rail from '../../../shared/ui/rail.ts';
import SectionHeading from '../../../shared/ui/section-heading.ts';
import UserCard from './user-card.component.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { passOver, recallPassedOver } from '../lib/passed-over.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSocial } from '../stores/social.store.ts';

/** How long a card takes to fade and then close its gap: the fade is the first part, the closing the rest. */
const LEAVE_MS = 420;

/**
 * A card fades and shrinks, then its width and the gap after it close up, so the cards behind it slide
 * into its place instead of jumping there. Resolves once it is done, or at once with reduced motion.
 */
async function leave(card: HTMLElement)
{
    card.style.pointerEvents = 'none';

    if (typeof card.animate !== 'function' || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches))
    {
        return;
    }

    const gap = card.parentElement === null ? 0 : Number.parseFloat(getComputedStyle(card.parentElement).columnGap) || 0;
    const width = `${ card.offsetWidth }px`;
    const motion = card.animate(
        [
            { opacity: 1, transform: 'scale(1)', width, marginInlineEnd: '0px' },
            { opacity: 0, transform: 'scale(0.9)', width, marginInlineEnd: '0px', offset: 0.45 },
            { opacity: 0, transform: 'scale(0.9)', width: '0px', marginInlineEnd: `${ -gap }px` }
        ],
        { duration: LEAVE_MS, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', fill: 'forwards' }
    );

    // A hidden tab may hold the animation back; the card still goes.
    await Promise.race([
        motion.finished.catch(() => undefined),
        new Promise((done) => setTimeout(done, LEAVE_MS + 100))
    ]);
}

/**
 * People the reader may know, as cards that slide sideways over the Chats tabs. It shows only once
 * there is someone to suggest: a strip of skeletons or an error over every visit to Chats would push
 * the conversations down for nothing.
 */
export default function SuggestionStrip(props: { class?: string } = {})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        /** The people whose cards have left this strip: closed ones for good, asked ones until the suggestions are read again without them. */
        const [gone, setGone] = createSignal<ReadonlySet<string>>(new Set(recallPassedOver()));
        const people = createMemo(() => social.reading('suggestions') === 'read'
            ? social.suggestions().filter((person) => !gone().has(person.id))
            : []);
        const shown = createMemo(() => people().length > 0);
        const cards = new Map<string, HTMLElement>();

        const hide = (id: string, hidden: boolean) =>
        {
            const next = new Set(gone());

            if (hidden)
            {
                next.add(id);
            }
            else
            {
                next.delete(id);
            }
            setGone.set(next);
        };

        // The card leaves before the request goes: sent first, the suggestions read again on its answer
        // could take the card away halfway through its leaving. A refusal brings it back.
        const add = async (id: string) =>
        {
            const card = cards.get(id);

            if (card !== undefined)
            {
                await leave(card);
            }
            hide(id, true);

            if (!await attempt(social.add(id), locale.t('person.added')))
            {
                hide(id, false);
            }
        };

        const pass = async (id: string) =>
        {
            const card = cards.get(id);

            if (card !== undefined)
            {
                await leave(card);
            }
            passOver(id);
            hide(id, true);
        };

        onMount(() => social.want('suggestions'));

        return Show({
            get when() { return shown(); },
            children: () => h('section', { class: () => props.class, 'aria-labelledby': 'chats-suggestions' },
                SectionHeading({ get title() { return locale.t('friends.tab.suggestions'); }, id: 'chats-suggestions' }),
                Rail({
                    get label() { return locale.t('friends.tab.suggestions'); },
                    // Each swipe settles on a card, so a let-go row glides to the next one instead of stopping between two.
                    inner: 'snap-mandatory',
                    children: () => For({
                        get each() { return people(); },
                        key: (person) => person.id,
                        children: (person) => h('div',
                            {
                                class: 'w-40 shrink-0 snap-start',
                                ref: (element: HTMLDivElement) => cards.set(person().id, element)
                            },
                            UserCard({
                                get person() { return person(); },
                                onAdd: (id) => void add(id),
                                onPass: (id) => void pass(id)
                            })
                        )
                    })
                })
            )
        });
    });
}
