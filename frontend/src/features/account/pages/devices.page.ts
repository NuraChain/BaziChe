import { useHead, createMemo, onMount, h, Show, For, componentScope } from 'azerothjs';

import DeviceRow from '../components/device-row.component.ts';
import KeyNotice from '../components/key-notice.component.ts';
import Page from '../../../shared/ui/page.ts';
import Button from '../../../shared/ui/button.ts';
import ConfirmSheet from '../../../shared/ui/confirm-sheet.ts';
import EmptyState from '../../../shared/ui/empty-state.ts';
import ErrorState from '../../../shared/ui/error-state.ts';
import SectionHeading from '../../../shared/ui/section-heading.ts';
import Skeleton from '../../../shared/ui/skeleton.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useDevices } from '../stores/devices.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import { useOverlay } from '../../../shared/stores/overlay.store.ts';

export default function DevicesPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const devices = useDevices();
        const device = useDevice();
        const toasts = useToasts();

        useHead({ title: () => locale.t('devices.title') });

        const act = async (work: Promise<void>, said: 'devices.revoked') =>
        {
            try
            {
                await work;
                toasts.show({ kind: 'success', text: locale.t(said) });
            }
            catch (error)
            {
                toasts.show({ kind: 'error', text: locale.t(whyFailed(error, 'devices.actionFailed')) });
            }
        };
        const rows = createMemo(() => devices.devices());
        const overlay = useOverlay();
        /** Signing a device out cannot be taken back, so it is asked first, naming the device. */
        const revoke = async (id: string) =>
        {
            const label = rows().find((one) => one.id === id)?.label ?? '';
            const name = label === '' ? locale.t('devices.unnamed') : label;
            const yes = await overlay.open(
                ConfirmSheet,
                {
                    title: locale.t('devices.revokeAsk', { name }),
                    lead: locale.t('devices.revokeAskLead'),
                    confirm: locale.t('devices.revoke'),
                    destructive: true
                },
                { label: locale.t('devices.revoke') }
            ).closed === true;

            if (yes)
            {
                await act(devices.revoke(id), 'devices.revoked');
            }
        };
        const live = createMemo(() => rows().filter((one) => !one.revoked));
        const retired = createMemo(() => rows().filter((one) => one.revoked));
        const listed = createMemo(() => live().length > 0);
        const listRead = createMemo(() => devices.reading());
        const gathering = createMemo(() => listRead() === 'reading');
        const unlisted = createMemo(() => listRead() === 'failed');
        const nothing = createMemo(() => listRead() === 'read' && !listed());
        const shelved = createMemo(() => retired().length > 0);
        const known = createMemo(() => devices.known());
        const unknown = createMemo(() => !known() && !unlisted());
        const keyless = createMemo(() => devices.readiness() === 'absent');
        const faulted = createMemo(() => devices.failure() !== null);
        const suggestion = createMemo(() => locale.t(device.posture() === 'phone' ? 'devices.namePhone' : 'devices.nameDesktop'));
        onMount(() => {
            void devices.refresh();
        });

        return Page({
            width: 'narrow',
            get label() { return locale.t('devices.title'); },
            onRefresh: () => void devices.refresh(),
            children: () => [
                // No heading of its own: the bar above names the page. The line on what a device is stays.
                h('p', { class: 'mb-6 max-w-[40rem] text-ui-md text-muted' }, () => locale.t('devices.lead')),
                h('div', { class: 'flex flex-col gap-6' },
                    Show({
                        get when() { return unknown(); },
                        children: () => h('div', { class: 'rounded-panel border border-line bg-field p-4', 'data-reading': true },
                            h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                            Skeleton({ get lines() { return 2; } })
                        )
                    }),
                    Show({
                        get when() { return known(); },
                        children: () => KeyNotice({
                            get state() { return devices.readiness(); },
                            children: () => Show({
                                get when() { return keyless(); },
                                children: () => Button({
                                    variant: 'primary',
                                    size: 'sm',
                                    leading: 'wallet',
                                    get loading() { return devices.busy(); },
                                    onClick: () => void devices.enrol(suggestion()),
                                    children: () => locale.t('devices.enrol')
                                })
                            })
                        })
                    }),
                    Show({
                        get when() { return faulted(); },
                        children: () => h('p', { class: 'text-ui-sm text-danger', role: 'alert' },
                            () => locale.t(devices.failure() === 'refused' ? 'devices.refused' : 'devices.unavailable')
                        )
                    }),
                    h('section', { 'aria-labelledby': 'devices-live' },
                        SectionHeading({ id: 'devices-live', get title() { return locale.t('devices.live'); } }),
                        Show({
                            get when() { return gathering(); },
                            children: () => h('div', { class: 'flex flex-col gap-2', 'data-reading': true },
                                h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                                Skeleton({
                                    avatar: true,
                                    get lines() { return 2; },
                                    class: 'rounded-panel border border-line bg-field p-4'
                                })
                            )
                        }),
                        Show({
                            get when() { return unlisted(); },
                            children: () => ErrorState({
                                get error() { return devices.failed(); },
                                onRetry: () => void devices.refresh(),
                                class: 'py-8'
                            })
                        }),
                        Show({
                            get when() { return nothing(); },
                            children: () => EmptyState({
                                icon: 'key',
                                get title() { return locale.t('devices.empty'); },
                                get lead() { return locale.t('devices.emptyLead'); },
                                class: 'py-8'
                            })
                        }),
                        Show({
                            get when() { return listed(); },
                            children: () => h('ul', { class: 'flex flex-col gap-2', 'aria-label': () => locale.t('devices.live') },
                                For({
                                    get each() { return live(); },
                                    key: (one) => one.id,
                                    children: (one) => h('li', {},
                                        DeviceRow({
                                            get device() { return one(); },
                                            get state() { return devices.stateOf(one()); },
                                            get current() { return one().id === devices.current(); },
                                            get busy() { return devices.busy(); },
                                            onRevoke: (id) => void revoke(id)
                                        })
                                    )
                                })
                            )
                        })
                    ),
                    Show({
                        get when() { return shelved(); },
                        children: () => h('section', { 'aria-labelledby': 'devices-retired' },
                            SectionHeading({
                                id: 'devices-retired',
                                get title() { return locale.t('devices.retired'); }
                            }),
                            h('p', { class: 'pb-2 text-ui-sm text-muted' }, () => locale.t('devices.retiredLead')),
                            h('ul', { class: 'flex flex-col gap-2', 'aria-label': () => locale.t('devices.retired') },
                                For({
                                    get each() { return retired(); },
                                    key: (one) => one.id,
                                    children: (one) => h('li', {},
                                        DeviceRow({
                                            get device() { return one(); },
                                            get state() { return devices.stateOf(one()); },
                                            get current() { return false; },
                                            get busy() { return devices.busy(); },
                                            onRevoke: (id) => void revoke(id)
                                        })
                                    )
                                })
                            )
                        )
                    })
                )
            ]
        });
    });
}
