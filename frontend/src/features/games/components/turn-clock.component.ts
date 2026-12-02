import { untrack, createSignal, onMount, createEffect, createMemo, Show, h, componentScope } from 'azerothjs';

import Icon from '../../../shared/icons/icon.component.ts';
import { createSound, type SoundHandle } from '../../../engine/core/sound.ts';
import { haptic } from '../../../shared/lib/haptics.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSettings } from '../../account/stores/settings.store.ts';

const URGENT_AT = 10;

const MINUTE = 60;

const HOUR = 60 * MINUTE;

const TICK_FROM = 5;

const HIGH_FROM = 2;

export default function TurnClock(props: { remainingMs?: number; over: boolean; yours?: boolean; class?: string; brief?: boolean; dark?: boolean })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const settings = useSettings();

        let sound: SoundHandle | null = null;

        let told: number | null = null;

        let counted: number | undefined = untrack(() => props.remainingMs);

        let counting = untrack(() => props.yours === true);
        const [now, setNow] = createSignal(runtime().clock.now());
        const [endsAt, setEndsAt] = createSignal<number | null>(null);
        onMount(() => {
            sound = createSound(untrack(() => settings.settings().sound));

            let stop: (() => void) | null = null;

            const tick = () =>
            {
                setNow.set(runtime().clock.now());
            };

            const run = () =>
            {
                stop ??= runtime().clock.every(1000, tick);
            };

            const rest = () =>
            {
                stop?.();
                stop = null;
            };

            if (typeof document === 'undefined' || document.visibilityState === 'visible')
            {
                run();
            }

            const watch = () =>
            {
                if (document.visibilityState === 'visible')
                {
                    tick();
                    run();
                }
                else
                {
                    rest();
                }
            };

            document.addEventListener('visibilitychange', watch);

            return () =>
            {
                document.removeEventListener('visibilitychange', watch);
                rest();
                sound?.dispose();
                sound = null;
            };
        });
        createEffect(() => {
            const on = settings.settings().sound;

            untrack(() => sound?.setEnabled(on));
        });
        createEffect(() => {
            const left = props.remainingMs;
            const at = runtime().clock.now();

            setEndsAt.set(left === undefined ? null : at + left);
            setNow.set(at);
        });
        const secondsLeft = createMemo(() => { const endsAtNow = endsAt(); return props.over || endsAtNow === null
            ? null
            : Math.max(0, Math.round((endsAtNow - now()) / 1000)); });
        createEffect(() => {
            const left = secondsLeft();
            const yours = props.yours === true;
            const given = props.remainingMs;

            untrack(() =>
            {
                if (given !== counted || yours !== counting)
                {
                    counted = given;
                    counting = yours;
                    told = null;
                    return;
                }

                if (!yours || left === null || left > TICK_FROM)
                {
                    told = null;
                    return;
                }

                if (left < 1 || left === told)
                {
                    return;
                }

                told = left;
                sound?.play(left <= HIGH_FROM ? 'tick-hi' : 'tick', { urgent: true });

                if (left === TICK_FROM)
                {
                    haptic('warn');
                }
            });
        });
        const says = createMemo(() => ((): string | null =>
        {
            if (secondsLeft() === null)
            {
                return null;
            }

            if (secondsLeft() === 0)
            {
                return locale.t('match.deadline.expiring');
            }

            if (secondsLeft()! < 90)
            {
                return locale.t('match.deadline', { seconds: locale.n(secondsLeft()!) });
            }

            if (secondsLeft()! < 90 * MINUTE)
            {
                return locale.t('match.deadline.minutes', { minutes: locale.n(Math.round(secondsLeft()! / MINUTE)) });
            }

            return locale.t('match.deadline.hours', { hours: locale.n(Math.round(secondsLeft()! / HOUR)) });
        })());
        const running = createMemo(() => says() !== null);
        const brief = createMemo(() => props.brief === true);
        const short = createMemo(() => ((): string =>
        {
            if (secondsLeft() === null)
            {
                return '';
            }

            if (secondsLeft()! < 90)
            {
                return locale.t('match.deadline.brief', { seconds: locale.n(secondsLeft()!) });
            }

            if (secondsLeft()! < 90 * MINUTE)
            {
                return locale.t('match.deadline.brief.minutes', { minutes: locale.n(Math.round(secondsLeft()! / MINUTE)) });
            }

            return locale.t('match.deadline.brief.hours', { hours: locale.n(Math.round(secondsLeft()! / HOUR)) });
        })());

        return Show({
            get when() { return running(); },
            children: () => h('span',
                {
                    'data-theme': () => props.dark ? 'dark' : undefined,
                    class: () =>
                    {
                        const secondsLeftNow = secondsLeft();
                        return [
                        'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-ui-xs font-semibold',
                        secondsLeftNow !== null && secondsLeftNow <= URGENT_AT ? 'border-danger/40 bg-danger/10 text-danger' : 'border-line bg-raised text-muted',
                        props.class ?? ''
                    ].filter(Boolean).join(' ');
                    }
                },
                Icon({ name: 'timer', get size() { return 13; } }),
                Show({
                    get when() { return brief(); },
                    fallback: () => h('span', {}, () => says()),
                    children: () => h('span', { class: 'contents' },
                        h('span', { 'aria-hidden': 'true' }, () => short()),
                        h('span', { class: 'sr-only' }, () => says())
                    )
                })
            )
        });
    });
}
