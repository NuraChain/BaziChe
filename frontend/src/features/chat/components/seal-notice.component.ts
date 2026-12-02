import { createMemo, Show, h, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import type { IconName } from '../../../shared/icons/registry.ts';
import type { Readiness } from '../../../shared/crypto/device-state.ts';
import type { MemberSealState, SendBlock } from '../../../shared/crypto/seal-state.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useDevices } from '../../account/stores/devices.store.ts';
import { useEnrolment } from '../../account/stores/enrolment.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.component.ts';

type Blocked = Exclude<MemberSealState, 'ready'>;

const ICON: Record<Blocked, IconName> = {
    'no-device': 'info',
    'needs-chain': 'info',
    tampered: 'alert'
};

const SAYS: Record<Blocked, MessageKey> = {
    'no-device': 'seal.noDevice',
    'needs-chain': 'seal.needsChain',
    tampered: 'seal.tampered'
};

const BROWSER: Record<Exclude<Readiness, 'ready'>, MessageKey> = {
    unsupported: 'seal.deviceUnsupported',
    absent: 'seal.noKeysHere'
};

const BROWSER_ICON: Record<Exclude<Readiness, 'ready'>, IconName> = {
    unsupported: 'error-circle',
    absent: 'key'
};

const SAYS_MINE: Record<Blocked, MessageKey> = {
    'no-device': 'seal.noDeviceMine',
    'needs-chain': 'seal.needsChainMine',
    tampered: 'seal.tamperedMine'
};

export default function SealNotice(props: { stop: SendBlock | null })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const devices = useDevices();
        const enrolment = useEnrolment();
        const clear = createMemo(() => props.stop === null);
        const shown = createMemo(() => props.stop !== null && props.stop.reason !== 'pending' ? props.stop : null);
        const keyless = createMemo(() =>
        {
            const shownNow = shown();
            return shownNow !== null && shownNow.reason === 'browser' && shownNow.readiness === 'absent';
        });
        const plain = createMemo(() => keyless() ? null : shown());

        return [
            Show({
                get when() { return clear(); },
                children: () => h('p', { class: 'flex items-start gap-2 px-3 py-1.5 text-ui-xs text-faint' },
                    Icon({ name: 'lock', get size() { return 14; }, class: 'mt-0.5 shrink-0' }),
                    h('span', {}, () => locale.t('seal.sealed'))
                )
            }),
            Show({
                get when() { return keyless(); },
                children: () => h('div', { class: '@container rounded-tile border border-line bg-field', 'data-keyless': true },
                    h('div', { class: 'flex flex-col gap-3 p-3 @sm:flex-row @sm:items-center' },
                        h('div', { class: 'flex min-w-0 flex-1 items-start gap-3' },
                            h('span',
                                {
                                    class: 'grid size-9 shrink-0 place-items-center rounded-full bg-accent/15 text-accent',
                                    'aria-hidden': 'true'
                                },
                                Icon({ name: 'key', get size() { return 18; } })
                            ),
                            h('div', { class: 'min-w-0' },
                                h('p', { class: 'text-ui-sm font-semibold text-text' },
                                    () => locale.t('seal.keyless.title')
                                ),
                                h('p', { class: 'mt-0.5 text-ui-xs text-muted' }, () => locale.t('seal.keyless.body'))
                            )
                        ),
                        Button({
                            variant: 'primary',
                            size: 'sm',
                            leading: 'wallet',
                            class: 'w-full shrink-0 @sm:w-auto',
                            get loading() { return devices.busy(); },
                            onClick: () => void enrolment.give(),
                            children: () => locale.t('devices.enrol')
                        })
                    )
                )
            }),
            Show({
                get when() { return plain(); },
                children: (sealed) => h('div',
                    {
                        class: () =>
                        {
                            const sealedNow = sealed();
                            return [
                                'flex flex-wrap items-start gap-2 rounded-tile border px-3 py-2 text-ui-sm',
                                sealedNow.reason === 'member' && sealedNow.member.state === 'tampered'
                                    ? 'border-danger/40 bg-danger/10 text-danger'
                                    : 'border-line bg-field text-muted'
                            ].join(' ');
                        },
                        role: () =>
                        {
                            const sealedNow = sealed();
                            return sealedNow.reason === 'member' && sealedNow.member.state === 'tampered'
                                ? 'alert'
                                : undefined;
                        }
                    },
                    Icon({
                        get name()
                        {
                            const sealedNow = sealed();
                            return sealedNow.reason === 'browser'
                                ? BROWSER_ICON[sealedNow.readiness]
                                : ICON[sealedNow.member.state];
                        },
                        get size() { return 16; },
                        class: 'mt-0.5 shrink-0'
                    }),
                    h('span', { class: 'min-w-0 flex-1' },
                        () =>
                        {
                            const sealedNow = sealed();
                            return sealedNow.reason === 'browser'
                                ? locale.t(BROWSER[sealedNow.readiness])
                                : sealedNow.member.isMe
                                    ? locale.t(SAYS_MINE[sealedNow.member.state])
                                    : locale.t(SAYS[sealedNow.member.state], { who: sealedNow.member.handle });
                        }
                    )
                )
            })
        ];
    });
}
