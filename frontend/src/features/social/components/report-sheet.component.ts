import { createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import type { ReportCategory } from '../../chat/data/chat.ts';
import { decodeDisclosed, decodeVoice } from '../../chat/lib/body.ts';
import { plainOf } from '../../chat/lib/markdown.ts';
import { voiceClock } from '../../chat/components/gist.ts';
import { useChat } from '../../chat/stores/chat.store.ts';
import { useGroups } from '../../groups/stores/groups.store.ts';
import { usePeople } from '../stores/people.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { useSocial } from '../stores/social.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Button from '../../../shared/ui/button.ts';
import Field from '../../../shared/ui/field.ts';
import TextArea from '../../../shared/ui/text-area.ts';
import IconButton from '../../../shared/ui/icon-button.ts';
import Toggle from '../../../shared/ui/switch.ts';

const CATEGORIES: ReportCategory[] = ['harassment', 'spam', 'cheating', 'inappropriate', 'other'];

/**
 * Filing a report, and choosing whether to show a message with it.
 *
 * `disclose` is passed by whatever opened this sheet - a long press on a message hands over that
 * message and nothing else. The sheet says plainly which of the two is happening, because "report
 * this person" and "show a moderator this sentence" are different acts and somebody should know
 * which one they are performing.
 */
export default function ReportSheet(props: OverlayProps & {
    personId: string;
    disclose?: { conversationId: string; messageId: string; text: string; frankingKey: string };
})
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const social = useSocial();
        const toasts = useToasts();
        const people = usePeople();
        const chat = useChat();
        const groups = useGroups();
        const [category, setCategory] = createSignal('harassment' as ReportCategory);
        const [alsoBlock, setAlsoBlock] = createSignal(false);
        const [toGroup, setToGroup] = createSignal(true);
        const [sending, setSending] = createSignal(false);
        /** What the reporter adds in their own words; optional, and sent only when it says something. */
        const [details, setDetails] = createSignal('');
        /** The group whose room the line shown is in, whose staff the report can go to as well (MS-D40). */
        const crew = createMemo(() => (() =>
        {
            const room = props.disclose === undefined ? undefined : chat.conversation(props.disclose.conversationId);
            return room?.groupId === undefined || room.groupId === null ? undefined : groups.byId(room.groupId);
        })());
        const grouped = createMemo(() => crew() !== undefined);
        const groupWords = createMemo(() => locale.t('report.toGroup', { group: crew()?.name ?? '' }));
        const person = createMemo(() => people.byHandle(props.personId));
        const name = createMemo(() =>
        {
            const personNow = person();
            return personNow === null ? props.personId : personNow.displayName.split(' ')[0];
        });
        /** The line the report will show, as a quote says it: what is disclosed is the document it was sealed in. */
        const showing = createMemo(() => (() =>
        {
            const raw = props.disclose?.text ?? '';
            const said = decodeDisclosed(raw);

            if (said !== null)
            {
                return plainOf(said.text, locale.t('chat.spoilerPreview'));
            }

            const spoken = decodeVoice(raw);

            return spoken === null ? '' : locale.t('chat.voiceGist', { time: voiceClock(Math.round(spoken.voice.ms / 1000), locale.n) });
        })());
        /**
         * Files the report, and says what actually happened.
         *
         * It used to show "Report sent" and close before the request resolved, so a refused disclosure -
         * a message that expired, a verification that failed, a network that dropped - read as success
         * and the person believed moderation had their evidence. On a safety surface that is the worst
         * possible failure mode: somebody stops looking for another way to get help.
         */
        const submit = async () =>
        {
            if (sending())
            {
                return;
            }
            setSending.set(true);

            try
            {
                await social.report(
                    props.personId,
                    category(),
                    props.disclose === undefined || !grouped() || !toGroup() ? props.disclose : { ...props.disclose, group: true },
                    details()
                );
            }
            catch
            {
                setSending.set(false);
                toasts.show({ kind: 'error', text: locale.t('report.failed') });
                return;
            }

            const blocked = !alsoBlock() || await social.block(props.personId).then(() => true, () => false);

            toasts.show(blocked
                ? { kind: 'success', text: locale.t('report.sent') }
                : { kind: 'warning', text: locale.t('report.blockFailed') });
            props.close(true);
        };

        return h('div', { class: 'flex flex-col gap-5 p-5' },
            h('header', { class: 'flex items-start justify-between gap-3' },
                h('div', {},
                    h('h2', { class: 'title text-ui-xl text-text' }, () => locale.t('report.title', { name: name() })),
                    h('p', { class: 'mt-2 text-ui-base text-muted' }, () => locale.t('report.lead')),
                    Show({
                        get when() { return props.disclose !== undefined; },
                        children: () => h('p',
                            { class: 'mt-3 rounded-tile border border-line bg-sunk px-3 py-2 text-ui-sm text-muted' },
                            h('span', { class: 'block text-ui-xs text-faint' }, () => locale.t('report.showing')),
                            h('span', { dir: 'auto', class: 'mt-1 block text-text', 'data-showing': true },
                                () => showing()
                            )
                        )
                    })
                ),
                IconButton({
                    icon: 'close',
                    get label() { return locale.t('common.close'); },
                    variant: 'secondary',
                    onClick: () => props.close(false)
                })
            ),
            h('fieldset', {},
                h('legend', { class: 'sr-only' }, () => locale.t('report.title', { name: name() })),
                h('ul', { class: 'flex flex-col gap-1' },
                    For({
                        get each() { return CATEGORIES; },
                        key: (entry) => entry,
                        children: (entry) => h('li', {},
                            h('button',
                                {
                                    type: 'button',
                                    class: () => [
                                        'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-tile border px-3 text-start text-ui-base transition-colors',
                                        category() === entry()
                                            ? 'border-danger bg-danger/10 text-text'
                                            : 'border-line text-muted hover:bg-raised/60'
                                    ].join(' '),
                                    'aria-pressed': () => category() === entry(),
                                    onClick: () => setCategory.set(entry())
                                },
                                h('span',
                                    {
                                        'aria-hidden': 'true',
                                        class: () => [
                                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                                            category() === entry() ? 'border-danger bg-danger' : 'border-line'
                                        ].join(' ')
                                    }
                                ),
                                () => locale.t(`report.category.${ entry() }`)
                            )
                        )
                    })
                )
            ),
            Show({
                get when() { return grouped(); },
                children: () => h('div', { class: 'flex flex-col gap-1', 'data-to-group': true },
                    Toggle({
                        get checked() { return toGroup(); },
                        get label() { return groupWords(); },
                        onChange: (checked) => setToGroup.set(checked)
                    }),
                    h('p', { class: 'ps-1 text-ui-xs text-muted' }, () => locale.t('report.toGroupHint'))
                )
            }),
            Field({
                id: 'report-details',
                get label() { return locale.t('report.details'); },
                optional: true,
                children: () => TextArea({
                    id: 'report-details',
                    get value() { return details(); },
                    get placeholder() { return locale.t('report.detailsPlaceholder'); },
                    get maxlength() { return 1000; },
                    onInput: (value) => setDetails.set(value)
                })
            }),
            Toggle({
                get checked() { return alsoBlock(); },
                get label() { return locale.t('report.alsoBlock'); },
                onChange: (checked) => setAlsoBlock.set(checked)
            }),
            h('div', { class: 'flex flex-col gap-2 sm:flex-row-reverse' },
                Button({
                    variant: 'destructive',
                    block: true,
                    leading: 'report',
                    get loading() { return sending(); },
                    get onClick() { return submit; },
                    children: () => locale.t('report.submit')
                }),
                Button({
                    variant: 'secondary',
                    block: true,
                    onClick: () => props.close(false),
                    children: () => locale.t('common.cancel')
                })
            )
        );
    });
}
