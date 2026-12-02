import { createMemo, h, Show, componentScope } from 'azerothjs';

import Avatar from '../../../shared/ui/avatar.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import Slider from '../../../shared/ui/slider.component.ts';
import { aboutPerson } from '../../social/lib/person-menu.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { LOUDEST, useVoice } from '../stores/voice.store.ts';

export default function VoicePeer(props: { who: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const people = usePeople();
        const voice = useVoice();
        const person = createMemo(() => voice.people().find((one) => one.who === props.who) ?? null);
        const known = createMemo(() => people.byHandle(props.who));
        const name = createMemo(() =>
        {
            const knownNow = known();
            return knownNow === null ? props.who : locale.text(knownNow.displayName);
        });
        const speaking = createMemo(() =>
        {
            const personNow = person();
            return personNow !== null && personNow.speaking;
        });
        const silenced = createMemo(() =>
        {
            const personNow = person();
            return personNow !== null && personNow.silenced;
        });
        const talks = createMemo(() =>
        {
            const personNow = person();
            return personNow !== null && personNow.talk;
        });
        const volume = createMemo(() =>
        {
            const personNow = person();
            return personNow === null ? 1 : personNow.volume;
        });
        const line = createMemo(() => voice.lines()[props.who] ?? null);
        const state = createMemo(() => { const personNow = person(); const lineNow = line(); return personNow === null || !personNow.talk
            ? 'apart'
            : (personNow.link === 'failed' ? 'failed' : (personNow.link !== 'connected' ? 'connecting' : (lineNow === null || lineNow.path === 'none' ? 'measuring' : 'measured'))); });
        const measured = createMemo(() => state() === 'measured');
        const alarm = createMemo(() =>
        {
            const stateNow = state();
            return stateNow === 'apart' || stateNow === 'failed';
        });
        const status = createMemo(() =>
        {
            const stateNow = state();
            return locale.t(
                stateNow === 'apart'
                    ? 'voice.apart'
                    : stateNow === 'failed'
                        ? 'voice.failed'
                        : stateNow === 'connecting' ? 'voice.connecting' : 'voice.line.measuring'
            );
        });
        const path = createMemo(() =>
        {
            const lineNow = line();
            return lineNow !== null && lineNow.path === 'direct'
                ? locale.t('voice.line.direct')
                : locale.t('voice.line.carried');
        });
        const hasTrip = createMemo(() =>
        {
            const lineNow = line();
            return lineNow !== null && lineNow.trip !== null;
        });
        const trip = createMemo(() =>
        {
            const lineNow = line();
            return lineNow === null || lineNow.trip === null
                ? ''
                : locale.t(
                    lineNow.path === 'direct' ? 'voice.line.trip' : 'voice.line.server',
                    { ms: locale.n(lineNow.trip) }
                );
        });
        const hasJitter = createMemo(() =>
        {
            const lineNow = line();
            return lineNow !== null && lineNow.jitter !== null;
        });
        const jitter = createMemo(() =>
        {
            const lineNow = line();
            return lineNow === null || lineNow.jitter === null
                ? ''
                : locale.t('voice.line.jitter', { ms: locale.n(lineNow.jitter) });
        });
        const hasLost = createMemo(() =>
        {
            const lineNow = line();
            return lineNow !== null && lineNow.lost !== null;
        });
        const lost = createMemo(() =>
        {
            const lineNow = line();
            return lineNow === null || lineNow.lost === null
                ? ''
                : locale.t(
                    'voice.line.lost',
                    { share: locale.n(lineNow.lost, { style: 'percent', maximumFractionDigits: 1 }) }
                );
        });
        const hasRate = createMemo(() =>
        {
            const lineNow = line();
            return lineNow !== null && lineNow.kbps !== null;
        });
        const rate = createMemo(() =>
        {
            const lineNow = line();
            return lineNow === null || lineNow.kbps === null
                ? ''
                : locale.t('voice.line.rate', { kbps: locale.n(lineNow.kbps) });
        });

        return h('div',
            {
                class: 'flex flex-col gap-2.5 px-3 py-3',
                'data-path': () =>
                {
                    const lineNow = line();
                    return lineNow === null ? undefined : lineNow.path;
                }
            },
            h('div', { class: 'flex min-w-0 items-center gap-3' },
                h('span',
                    {
                        class: () => [
                            'relative flex shrink-0 rounded-full transition-shadow duration-150',
                            speaking() ? 'ring-2 ring-live ring-offset-2 ring-offset-field' : ''
                        ].join(' ')
                    },
                    Avatar({ get person() { return known(); }, size: 'md' })
                ),
                h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                    h('button',
                        {
                            type: 'button',
                            class: 'min-w-0 cursor-pointer truncate text-start text-ui-sm font-semibold text-text hover:underline',
                            dir: 'auto',
                            'aria-haspopup': 'dialog',
                            'aria-label': () => locale.t('actions.about', { name: name() }),
                            onClick: () => aboutPerson(props.who)
                        },
                        () => name()
                    ),
                    Show({
                        get when() { return measured(); },
                        fallback: () => h('span',
                            {
                                class: () => ['text-ui-2xs', alarm() ? 'font-semibold text-danger' : 'text-muted'].join(' ')
                            },
                            () => status()
                        ),
                        children: () => h('span', { class: 'facts text-ui-2xs text-muted' },
                            h('span', { class: 'font-semibold text-text' }, () => path()),
                            Show({ get when() { return hasTrip(); }, children: () => h('span', {}, () => trip()) }),
                            Show({ get when() { return hasJitter(); }, children: () => h('span', {}, () => jitter()) }),
                            Show({ get when() { return hasLost(); }, children: () => h('span', {}, () => lost()) }),
                            Show({ get when() { return hasRate(); }, children: () => h('span', {}, () => rate()) })
                        )
                    })
                ),
                IconButton({
                    get icon() { return silenced() ? 'sound-off' : 'sound'; },
                    get label() { return locale.t(silenced() ? 'voice.unsilence' : 'voice.silence', { name: name() }); },
                    variant: 'ghost',
                    size: 'sm',
                    get pressed() { return silenced(); },
                    get disabled() { return !talks(); },
                    onClick: () => voice.silence(props.who)
                })
            ),
            Show({
                get when() { return talks(); },
                children: () => Slider({
                    get value() { return volume(); },
                    get min() { return 0; },
                    get max() { return LOUDEST; },
                    get ticks() { return [1]; },
                    get step() { return 0.05; },
                    get label() { return locale.t('voice.volumeOf', { name: name() }); },
                    get valueText() { return locale.n(volume(), { style: 'percent' }); },
                    onChange: (value) => voice.setLevel(props.who, value)
                })
            })
        );
    });
}
