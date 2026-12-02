import { untrack, createMemo, createEffect, h, componentScope } from 'azerothjs';

import type { GroupSwitch, GroupSwitches } from '../../../../../backend/src/contract.ts';
import type { GroupSummary } from '../../../shared/api/api.ts';
import { whyGroup } from '../lib/group-refusal.ts';
import { createGuesses, type Guess } from '../../../shared/lib/guess.ts';
import { useGroups } from '../stores/groups.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import GroupSwitchList from './group-switches.component.ts';

interface Wanted
{
    switches: GroupSwitches;
    approval: boolean;
}

/**
 * What a group's members may do, and whether joining asks first: the owner's to set.
 *
 * Each switch turns at the press, laid over whatever the group reads as until the read after its
 * answer lands. Requests leave one after another, each carrying the whole set as it then stands, so
 * the last request says the last press; a refusal takes its own press back and says why in the
 * group's words.
 */
export default function GroupPermissions(props: { group: GroupSummary })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const groups = useGroups();
        const toasts = useToasts();
        const guesses = createGuesses<Wanted>();
        const shown = createMemo(() => guesses.over({ switches: props.group.switches, approval: props.group.approval }));
        let last: Promise<unknown> = Promise.resolve();

        /** A read of the group has landed, so a press it was owed is shown by the group itself now. */
        createEffect(() => {
            void props.group;
            untrack(() => guesses.landed());
        });
        const press = (guess: Guess<Wanted>) =>
        {
            const before = last;
            const work = guesses.during(
                guess,
                async () =>
                {
                    await before.catch(() => undefined);
                    return groups.permissions(props.group.id, { switches: { ...shown().switches }, approval: shown().approval });
                },
                async () =>
                {
                    const failure = groups.viewFailed();
                    if (failure !== null)
                    {
                        throw failure;
                    }
                }
            );

            last = work;
            void work.then(
                () => toasts.show({ kind: 'success', text: locale.t('groups.perm.saved'), dedupe: `group-permissions:${ props.group.id }` }),
                (error: unknown) => toasts.show({ kind: 'warning', text: locale.t(whyGroup(error)), dedupe: `group-permissions:${ props.group.id }` })
            );
        };

        const flip = (name: GroupSwitch, on: boolean) => press((held) => ({ ...held, switches: { ...held.switches, [name]: on } }));

        const ask = (on: boolean) => press((held) => ({ ...held, approval: on }));

        return h('section', { class: 'flex flex-col gap-4', 'aria-label': () => locale.t('groups.tab.permissions') },
            h('div', { class: 'flex flex-col gap-1' },
                h('h2', { class: 'text-ui-lg font-semibold text-text' }, () => locale.t('groups.perm.title')),
                h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('groups.perm.lead'))
            ),
            GroupSwitchList({
                get switches() { return shown().switches; },
                get approval() { return shown().approval; },
                get onSwitch() { return flip; },
                get onApproval() { return ask; }
            })
        );
    });
}
