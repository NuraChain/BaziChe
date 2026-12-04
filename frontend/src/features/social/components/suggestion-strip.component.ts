import { createMemo, h, onMount, Show, componentScope } from 'azerothjs';

import SectionHeading from '../../../shared/ui/section-heading.ts';
import Suggestions from './suggestions.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { passedOver } from '../lib/passed-over.ts';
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
        const shown = createMemo(() => social.reading('suggestions') === 'read'
            && social.suggestions().some((person) => !passedOver().has(person.id)));

        onMount(() => social.want('suggestions'));

        return Show({
            get when() { return shown(); },
            children: () => h('section', { class: () => props.class, 'aria-labelledby': 'chats-suggestions' },
                SectionHeading({ get title() { return locale.t('friends.tab.suggestions'); }, id: 'chats-suggestions' }),
                Suggestions({ layout: 'rail', get label() { return locale.t('friends.tab.suggestions'); } })
            )
        });
    });
}
