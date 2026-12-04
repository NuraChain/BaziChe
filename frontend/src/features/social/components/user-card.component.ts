import { createMemo, componentScope } from 'azerothjs';

import type { Person } from '../../../shared/data/person.ts';
import { plateOf } from '../../../engine/looks/plates.ts';
import { aboutPerson } from '../lib/person-menu.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePresence } from '../stores/presence.store.ts';
import { useSocial } from '../stores/social.store.ts';
import PersonCard, { type PersonCardState } from '../../../shared/ui/person-card.ts';

/**
 * A suggested person's card, filled in from what the app knows of them: where the reader stands with
 * them, why they are suggested, whether they are here and the nameplate they wear. The card itself is
 * `shared/ui/person-card.ts`.
 */
export default function UserCard(props: { person: Person; onAdd: (id: string) => void; onPass?: (id: string) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const presence = usePresence();
        const state = createMemo((): PersonCardState =>
        {
            const relation = social.relation(props.person.id);

            return relation === 'none' ? 'stranger' : (relation === 'friend' ? 'friend' : 'asked');
        });
        const reason = createMemo(() =>
        {
            const why = social.reasonFor(props.person.id);

            return why.kind === 'mutual' ? locale.plural('friends.reason.mutual', why.count) : locale.t('friends.reason.new');
        });

        return PersonCard({
            get person() { return props.person; },
            get reason() { return reason(); },
            get state() { return state(); },
            get presence() { return presence.dot(props.person.id); },
            get plate() { return plateOf(props.person.nameplate) ?? undefined; },
            onOpen: () => aboutPerson(props.person.id),
            onAdd: () => props.onAdd(props.person.id),
            get onPass() { return props.onPass === undefined ? undefined : () => props.onPass?.(props.person.id); }
        });
    });
}
