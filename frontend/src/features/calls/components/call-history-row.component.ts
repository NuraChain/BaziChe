import { Link, createMemo, h, Show, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { placeCall } from '../lib/place-call.ts';
import type { CallRecord } from '../stores/call-history.store.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useSocial } from '../../social/stores/social.store.ts';
import { stampOf } from '../../chat/components/chat-time.ts';
import { recordMissed, recordSaid } from '../../chat/components/line-said.ts';
import GroupCrest from '../../groups/components/group-crest.component.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';

/**
 * One call in the Calls tab: who it was with or the group whose voice chat it was, which way it went
 * and how it ended in the words its line in the chat says (red for a call the reader missed), when,
 * and, for a call with somebody who is still a friend, the way to call them again. The row leads to
 * the conversation it was in.
 */
export default function CallHistoryRow(props: { call: CallRecord; now: number })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const people = usePeople();
        const groups = useGroups();
        const social = useSocial();
        const direct = createMemo(() => props.call.kind === 'direct');
        const person = createMemo(() => props.call.with === undefined ? null : people.byHandle(props.call.with));
        const group = createMemo(() => props.call.group === undefined ? null : groups.byId(props.call.group));
        const name = createMemo(() => direct()
            ? person()?.displayName ?? props.call.with ?? ''
            : group()?.name ?? props.call.group ?? '');
        const missed = createMemo(() => recordMissed(props.call));
        const said = createMemo(() => recordSaid(props.call, locale));
        const way = createMemo(() => missed() ? 'call-missed' : (props.call.out ? 'call-out' : 'call-in'));
        const stamp = createMemo(() => stampOf(locale, Date.parse(props.call.at), props.now));
        const friend = createMemo(() => direct() && props.call.with !== undefined && social.relation(props.call.with) === 'friend');

        return h('div', { class: 'flex items-center gap-1', 'data-call-record': () => props.call.id },
            Link({
                to: () => `/app/chats/${ props.call.room }`,
                class: 'flex min-w-0 flex-1 items-center gap-3 rounded-tile px-3 py-2.5 text-start hover:bg-raised',
                children: () => [
                    Show({
                        get when() { return group(); },
                        fallback: () => Avatar({ get person() { return person(); }, size: 'md' }),
                        children: (crew) => GroupCrest({
                            get crest() { return crew().crest; },
                            get hue() { return crew().hue; },
                            get photo() { return crew().photo; },
                            size: 'sm'
                        })
                    }),
                    h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                        h('span',
                            {
                                class: 'truncate text-ui-md font-medium text-text',
                                dir: 'auto',
                                'data-call-record-name': true
                            },
                            () => name()
                        ),
                        h('span',
                            {
                                'data-call-record-said': true,
                                class: () => [
                                    'flex min-w-0 items-center gap-1.5 text-ui-sm',
                                    missed() ? 'text-danger' : 'text-muted'
                                ].join(' ')
                            },
                            Icon({ get name() { return way(); }, get size() { return 14; }, class: 'shrink-0' }),
                            h('span', { class: 'truncate' }, () => said())
                        )
                    ),
                    h('span',
                        { class: 'shrink-0 self-start pt-0.5 text-ui-xs text-faint', 'data-call-record-at': true },
                        () => stamp()
                    )
                ]
            }),
            Show({
                get when() { return friend(); },
                children: () => h('span', { class: 'contents', 'data-call-record-back': true },
                    IconButton({
                        icon: 'call',
                        get label() { return locale.t('call.action', { name: name() }); },
                        variant: 'ghost',
                        onClick: () => void placeCall(props.call.room)
                    })
                )
            })
        );
    });
}
