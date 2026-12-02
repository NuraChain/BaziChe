import { createMemo, Show, h, componentScope } from 'azerothjs';

import Icon from '../../shared/icons/icon.component.ts';
import { haptic } from '../../lib/haptics.ts';
import { joinVoice } from '../../features/calls/lib/join-voice.ts';
import { keyName } from '../../features/calls/lib/talk-key.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { useSettings } from '../../features/account/stores/settings.store.ts';
import { useVoice } from '../../features/calls/stores/voice.store.ts';
import IconButton from '../../shared/ui/icon-button.component.ts';
import Spinner from '../../shared/ui/spinner.component.ts';
import Tooltip from '../../shared/ui/tooltip.component.ts';

export default function VoiceControl(props: { table: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const voice = useVoice();
        const settings = useSettings();
        const here = createMemo(() => voice.table() === props.table);
        const joining = createMemo(() => here() && voice.joining());
        const live = createMemo(() => voice.mic() === 'live');
        const holding = createMemo(() => settings.settings().voicePushToTalk && live() && !voice.muted());
        const holdLabel = createMemo(() => locale.t('voice.hold', { key: keyName(settings.settings().voiceTalkKey) }));
        const talking = createMemo(() => voice.people().filter((person) => !person.me).length);
        const speaking = createMemo(() => voice.people().some((person) => person.me && person.speaking));
        const join = () =>
        {
            haptic('select');
            void joinVoice(props.table, true);
        };

        return Show({
            get when() { return here(); },
            fallback: () => h('button',
                {
                    type: 'button',
                    class: 'flex h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-line-strong bg-field px-2.5 text-ui-sm font-semibold text-text transition-colors hover:border-accent/60 hover:bg-raised coarse:h-11 coarse:min-w-11 @md:px-3.5',
                    onClick: join
                },
                Icon({ name: 'voice', get size() { return 16; }, class: 'text-accent' }),
                h('span', { class: 'sr-only @md:not-sr-only' }, () => locale.t('voice.join'))
            ),
            children: () => h('span',
                {
                    class: 'flex shrink-0 items-center gap-0.5 rounded-full border border-accent/40 bg-accent/10 p-0.5',
                    role: 'group',
                    'aria-label': () => locale.t('voice.title')
                },
                Show({
                    get when() { return !joining(); },
                    fallback: () => h('span', { class: 'flex h-9 w-9 items-center justify-center coarse:h-11 coarse:w-11' },
                        Spinner({ get size() { return 16; }, class: 'text-accent' })
                    ),
                    children: () => Show({
                        get when() { return holding(); },
                        fallback: () => IconButton({
                            get icon() { return voice.muted() ? 'voice-off' : 'voice'; },
                            get label()
                            {
                                return locale.t(
                                    !live() ? 'voice.micUnavailable' : voice.muted() ? 'voice.unmute' : 'voice.mute'
                                );
                            },
                            variant: 'ghost',
                            get pressed() { return live() && !voice.muted(); },
                            get disabled() { return !live(); },
                            get class()
                            {
                                return speaking()
                                    ? 'rounded-full! text-live ring-2 ring-live/60'
                                    : voice.muted() ? 'rounded-full! text-muted' : 'rounded-full! text-accent';
                            },
                            onClick: () =>
                            {
                                haptic('tick');
                                voice.toggleMute();
                            }
                        }),
                        children: () => Tooltip({
                            get label() { return voice.talking() ? locale.t('voice.holding') : holdLabel(); },
                            children: () => h('button',
                                {
                                    type: 'button',
                                    class: () => [
                                        'flex h-9 w-9 cursor-pointer touch-none select-none items-center justify-center rounded-full transition-colors coarse:h-11 coarse:w-11',
                                        voice.talking() ? 'bg-live text-bright-ink' : 'text-accent hover:bg-raised'
                                    ].join(' '),
                                    'aria-label': () => holdLabel(),
                                    'aria-pressed': () => voice.talking(),
                                    onPointerdown: (event: PointerEvent) =>
                                    {
                                        (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
                                        haptic('tick');
                                        voice.press();
                                    },
                                    onPointerup: () => voice.release(),
                                    onPointercancel: () => voice.release(),
                                    onLostpointercapture: () => voice.release(),
                                    onKeydown: (event: KeyboardEvent) =>
                                    {
                                        if ((event.key === ' ' || event.key === 'Enter') && !event.repeat)
                                        {
                                            event.preventDefault();
                                            voice.press();
                                        }
                                    },
                                    onKeyup: () => voice.release(),
                                    onBlur: () => voice.release()
                                },
                                Icon({ name: 'voice', get size() { return 18; } })
                            )
                        })
                    })
                }),
                h('span', { class: 'hidden @md:contents' },
                    IconButton({
                        get icon() { return voice.deaf() ? 'deafen' : 'listen'; },
                        get label() { return locale.t(voice.deaf() ? 'voice.undeafen' : 'voice.deafen'); },
                        variant: 'ghost',
                        get pressed() { return voice.deaf(); },
                        get class() { return voice.deaf() ? 'rounded-full! text-danger' : 'rounded-full! text-muted'; },
                        onClick: () =>
                        {
                            haptic('tick');
                            voice.toggleDeafen();
                        }
                    })
                ),
                h('span',
                    {
                        class: 'tally hidden min-w-5 px-1 text-center text-ui-xs font-semibold text-muted @md:block',
                        'aria-label': () => locale.plural('voice.others', talking())
                    },
                    () => locale.n(talking())
                ),
                IconButton({
                    icon: 'hang-up',
                    get label() { return locale.t('voice.leave'); },
                    variant: 'ghost',
                    class: 'rounded-full! text-danger hover:bg-danger/15',
                    onClick: () =>
                    {
                        haptic('tick');
                        voice.leave();
                    }
                })
            )
        });
    });
}
