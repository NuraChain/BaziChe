import { createSignal, createMemo, h, Show, For, componentScope } from 'azerothjs';

import { LINK_HOURS, LINK_USES } from '../../../../../backend/src/contract.ts';
import { copyText } from '../../../shared/lib/clipboard.ts';
import { whyGroup } from '../lib/group-refusal.ts';
import { useGroupAdmin, type GroupLink } from '../stores/group-admin.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import Toggle from '../../../shared/ui/switch.component.ts';

/** How long a link works, or none for until it is revoked. */
type Lasts = (typeof LINK_HOURS)[number] | null;

/** How often it can be used, or none for any number of times. */
type Limit = (typeof LINK_USES)[number] | null;

const LASTS: readonly Lasts[] = [...LINK_HOURS, null];

const LIMITS: readonly Limit[] = [...LINK_USES, null];

/**
 * A new invite link: how long it works, how often it can be used and whether it asks first. Its
 * address is the server's to make, so the sheet waits for it and then draws it ready to copy; a
 * refusal is said above the button in its own words and every choice stays as it was.
 */
export default function GroupLinkSheet(props: OverlayProps)
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const admin = useGroupAdmin();
        const [hours, setHours] = createSignal<Lasts>(24);
        const [uses, setUses] = createSignal<Limit>(null);
        const [approval, setApproval] = createSignal(false);
        const [making, setMaking] = createSignal(false);
        const [made, setMade] = createSignal<GroupLink | null>(null);
        const [refused, setRefused] = createSignal('');
        const ready = createMemo(() => made() !== null);
        const hasRefusal = createMemo(() => refused() !== '');
        const address = createMemo(() => made()?.link ?? '');
        const lastsLabel = (choice: Lasts) => locale.t(choice === null ? 'groups.linkHours.ever' : `groups.linkHours.${ choice }`);

        const limitLabel = (choice: Limit) => locale.t(choice === null ? 'groups.linkTimes.ever' : `groups.linkTimes.${ choice }`);

        const chip = (chosen: boolean) => [
            'min-h-11 cursor-pointer rounded-control border px-3 py-2 text-ui-sm transition-colors',
            chosen ? 'border-accent bg-accent/10 text-text' : 'border-line bg-field text-muted hover:text-text'
        ].join(' ');

        const make = async () =>
        {
            if (making())
            {
                return;
            }
            setMaking.set(true);
            setRefused.set('');

            try
            {
                setMade.set(await admin.makeLink({ approval: approval(), ...(hours() === null ? {} : { hours: hours()! }), ...(uses() === null ? {} : { uses: uses()! }) }) ?? null);
            }
            catch (error)
            {
                setRefused.set(locale.t(whyGroup(error)));
            }
            finally
            {
                setMaking.set(false);
            }
        };

        const copy = () =>
        {
            if (made() !== null)
            {
                void copyText(made()!.link, 'groups.linkCopied', { dedupe: `group-link:${ made()!.id }` });
            }
        };

        return h('div', { class: 'flex flex-col gap-5 p-5' },
            SheetHeader({
                get title() { return locale.t(ready() ? 'groups.linkMade' : 'groups.linkNewTitle'); },
                onClose: () => props.close(made())
            }),
            Show({
                get when() { return ready(); },
                fallback: () => h('div', { class: 'flex flex-col gap-5' },
                    h('fieldset', { class: 'flex flex-col gap-2' },
                        h('legend', { class: 'mb-2 text-ui-md font-semibold text-text' },
                            () => locale.t('groups.linkLasts')
                        ),
                        h('div', { class: 'flex flex-wrap gap-2' },
                            For({
                                get each() { return [...LASTS]; },
                                key: (choice) => String(choice),
                                children: (choice) => h('button',
                                    {
                                        type: 'button',
                                        class: () => chip(hours() === choice()),
                                        'aria-pressed': () => hours() === choice(),
                                        onClick: () => setHours.set(choice())
                                    },
                                    () => lastsLabel(choice())
                                )
                            })
                        )
                    ),
                    h('fieldset', { class: 'flex flex-col gap-2' },
                        h('legend', { class: 'mb-2 text-ui-md font-semibold text-text' },
                            () => locale.t('groups.linkLimit')
                        ),
                        h('div', { class: 'flex flex-wrap gap-2' },
                            For({
                                get each() { return [...LIMITS]; },
                                key: (choice) => String(choice),
                                children: (choice) => h('button',
                                    {
                                        type: 'button',
                                        class: () => chip(uses() === choice()),
                                        'aria-pressed': () => uses() === choice(),
                                        onClick: () => setUses.set(choice())
                                    },
                                    () => limitLabel(choice())
                                )
                            })
                        )
                    ),
                    h('div', { class: 'rounded-panel border border-line bg-field px-3' },
                        Toggle({
                            get label() { return locale.t('groups.linkApproval'); },
                            get checked() { return approval(); },
                            onChange: (on) => setApproval.set(on)
                        })
                    ),
                    Show({
                        get when() { return hasRefusal(); },
                        children: () => h('p', { class: 'text-ui-sm text-danger', role: 'alert' }, () => refused())
                    }),
                    Button({
                        variant: 'primary',
                        block: true,
                        leading: 'invite',
                        get loading() { return making(); },
                        onClick: () => void make(),
                        children: () => locale.t('groups.linkMake')
                    })
                ),
                children: () => h('div', { class: 'flex flex-col gap-3' },
                    h('p',
                        {
                            class: 'break-all rounded-tile border border-line bg-sunk px-3 py-3 text-ui-sm text-text',
                            dir: 'ltr'
                        },
                        () => address()
                    ),
                    Button({
                        variant: 'primary',
                        block: true,
                        leading: 'copy',
                        get onClick() { return copy; },
                        children: () => locale.t('groups.linkCopy')
                    }),
                    Button({
                        variant: 'ghost',
                        block: true,
                        onClick: () => props.close(made()),
                        children: () => locale.t('common.close')
                    })
                )
            })
        );
    });
}
