import { createMemo, h, For, onMount, Show, componentScope } from 'azerothjs';

import Rail from '../../../shared/ui/rail.ts';
import SectionHeading from '../../../shared/ui/section-heading.ts';
import UserCard from './user-card.component.ts';
import { attempt } from '../../../shared/lib/attempt.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSocial } from '../stores/social.store.ts';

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
        const people = createMemo(() => social.reading('suggestions') === 'read' ? social.suggestions() : []);
        const shown = createMemo(() => people().length > 0);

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
                        children: (person) => h('div', { class: 'w-40 shrink-0 snap-start' },
                            UserCard({
                                get person() { return person(); },
                                onAdd: (id) => void attempt(social.add(id), locale.t('person.added'))
                            })
                        )
                    })
                })
            )
        });
    });
}
