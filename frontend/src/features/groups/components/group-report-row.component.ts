import { createMemo, h, Show, componentScope } from 'azerothjs';

import type { GroupReport } from '../../../shared/api/api.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { voiceClock } from '../../chat/components/gist.ts';
import Button from '../../../shared/ui/button.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import FriendRow from '../../social/components/friend-row.component.ts';

/**
 * One report about a line in a group's room, as its staff are shown it: who it is about, what for and
 * when, what was said, never who reported it. Open, it is closed as nothing to do or dealt with, or its
 * line taken out of the chat where that still can be; closed, it says how and who closed it.
 */
export default function GroupReportRow(props: {
    report: GroupReport;

    /** The line can be taken out of the chat from here: it is still there, and the room is known. */
    takable: boolean;

    /** The reader may mute, ban or remove somebody here, so the group's own sheet about the person is offered. */
    manageable: boolean;
    onClose: (outcome: 'dismissed' | 'actioned') => void;
    onTake: () => void;
    onManage: () => void;
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const open = createMemo(() => props.report.state === 'open');
        const gone = createMemo(() => props.report.line === undefined);
        const facts = createMemo(() => [
            locale.t(`report.category.${ props.report.category }`),
            locale.relative(Date.parse(props.report.at), { style: 'short' }),
            ...(gone() ? [locale.t('groups.reports.gone')] : [])
        ].join(' · '));
        /** The line as disclosed: its words, or what a voice message or a file is (MS-D45). */
        const said = createMemo(() => (() =>
        {
            const { text, voice, file } = props.report.said;

            if (voice !== undefined)
            {
                return locale.t('chat.voiceGist', { time: voiceClock(Math.round(voice / 1000), locale.n) });
            }

            if (file !== undefined)
            {
                const what = file.as === 'file' ? locale.t('chat.fileGist.file', { name: file.name }) : locale.t(file.as === 'photo' ? 'chat.fileGist.photo' : 'chat.fileGist.video');
                return text === undefined ? what : `${ what } · ${ text }`;
            }

            return text ?? locale.t('groups.reports.unreadable');
        })());
        const closed = createMemo(() => locale.t(props.report.state === 'actioned' ? 'groups.reports.wasActioned' : 'groups.reports.wasDismissed'));
        const closer = createMemo(() => props.report.closedBy ?? '');
        const when = createMemo(() => props.report.closedAt === undefined ? '' : locale.relative(Date.parse(props.report.closedAt), { style: 'short' }));
        const takable = createMemo(() => props.takable);
        const manageable = createMemo(() => props.manageable);

        return h('div',
            {
                class: 'flex flex-col gap-2 pb-3',
                'data-report': () => props.report.id,
                'data-state': () => props.report.state
            },
            FriendRow({
                get person() { return props.report.person; },
                get subtitle() { return facts(); },
                actionsApart: true,
                get actions()
                {
                    return h('span', { class: 'flex items-center' },
                        Show({
                            get when() { return manageable(); },
                            children: () => IconButton({
                                icon: 'more',
                                get label()
                                {
                                    return locale.t('groups.manage', { name: props.report.person.displayName });
                                },
                                variant: 'ghost',
                                size: 'sm',
                                onClick: () => props.onManage()
                            })
                        })
                    );
                }
            }),
            h('p',
                {
                    class: 'ms-15 me-2 whitespace-pre-wrap break-words rounded-tile border-s-2 border-line-strong bg-sunk px-3 py-2 text-ui-sm text-text',
                    dir: 'auto',
                    'data-said': true
                },
                () => said()
            ),
            Show({
                get when() { return open(); },
                fallback: () => h('p',
                    {
                        class: 'ms-15 me-2 flex flex-wrap items-center gap-x-1.5 text-ui-xs text-muted',
                        'data-closed': true
                    },
                    h('span', {}, () => closed()),
                    h('span', { 'aria-hidden': 'true' }, '·'),
                    h('span', { dir: 'ltr' }, '@', () => closer()),
                    h('span', { 'aria-hidden': 'true' }, '·'),
                    h('span', {}, () => when())
                ),
                children: () => h('span', { class: 'flex flex-wrap items-center gap-1.5 ps-15 pe-2' },
                    Show({
                        get when() { return takable(); },
                        children: () => Button({
                            variant: 'destructive-ghost',
                            size: 'sm',
                            leading: 'trash',
                            onClick: () => props.onTake(),
                            children: () => locale.t('groups.reports.take')
                        })
                    }),
                    Button({
                        variant: 'primary',
                        size: 'sm',
                        onClick: () => props.onClose('actioned'),
                        children: () => locale.t('groups.reports.action')
                    }),
                    Button({
                        variant: 'ghost',
                        size: 'sm',
                        onClick: () => props.onClose('dismissed'),
                        children: () => locale.t('groups.reports.dismiss')
                    })
                )
            })
        );
    });
}
