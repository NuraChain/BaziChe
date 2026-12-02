import { createMemo, onMount, h, Show, For, componentScope } from 'azerothjs';

import Button from '../../../shared/ui/button.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import VoiceInputSettings from './voice-input-settings.component.ts';
import VoiceOutputSettings from './voice-output-settings.component.ts';
import VoicePeer from './voice-peer.component.ts';
import { haptic } from '../../../shared/lib/haptics.ts';
import { joinVoice } from '../lib/join-voice.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useVoice } from '../stores/voice.store.ts';

export default function VoiceManager(props: OverlayProps & { table: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const voice = useVoice();
        const here = createMemo(() => voice.table() === props.table);
        const joining = createMemo(() => here() && voice.joining());
        const others = createMemo(() => voice.people().filter((one) => !one.me).map((one) => one.who));
        const company = createMemo(() => others().length > 0);
        const muted = createMemo(() => voice.muted());
        const deaf = createMemo(() => voice.deaf());
        const live = createMemo(() => voice.mic() === 'live');
        onMount(() => {
            return voice.watchLines();
        });

        return h('div', { class: 'flex flex-col gap-5 p-5' },
            SheetHeader({ get title() { return locale.t('voice.manager.open'); }, onClose: () => props.close() }),
            Show({
                get when() { return here(); },
                fallback: () => Panel({
                    stack: 'md',
                    children: () => [
                        h('p', { class: 'text-ui-sm text-muted' }, () => locale.t('voice.manager.out')),
                        Button({
                            variant: 'primary',
                            leading: 'voice',
                            class: 'self-start',
                            onClick: () => void joinVoice(props.table, true),
                            children: () => locale.t('voice.join')
                        })
                    ]
                }),
                children: () => [
                    h('div',
                        { class: 'flex flex-wrap gap-2', role: 'group', 'aria-label': () => locale.t('voice.title') },
                        Button({
                            get variant() { return muted() ? 'outline' : 'secondary'; },
                            get leading() { return muted() ? 'voice-off' : 'voice'; },
                            size: 'sm',
                            get disabled() { return !live() || joining(); },
                            get pressed() { return live() && !muted(); },
                            onClick: () =>
                            {
                                haptic('tick');
                                voice.toggleMute();
                            },
                            children: () => locale.t(
                                !live() ? 'voice.micUnavailable' : muted() ? 'voice.unmute' : 'voice.mute'
                            )
                        }),
                        Button({
                            get variant() { return deaf() ? 'destructive' : 'outline'; },
                            get leading() { return deaf() ? 'deafen' : 'listen'; },
                            size: 'sm',
                            onClick: () =>
                            {
                                haptic('tick');
                                voice.toggleDeafen();
                            },
                            children: () => locale.t(deaf() ? 'voice.undeafen' : 'voice.deafen')
                        }),
                        Button({
                            variant: 'destructive',
                            leading: 'hang-up',
                            size: 'sm',
                            onClick: () =>
                            {
                                haptic('tick');
                                voice.leave();
                            },
                            children: () => locale.t('voice.leave')
                        })
                    ),
                    h('section', { class: 'flex flex-col gap-3', 'aria-labelledby': 'voice-manager-people' },
                        h('h3', { id: 'voice-manager-people', class: 'label text-ui-sm text-text' },
                            () => locale.t('voice.manager.people')
                        ),
                        Show({
                            get when() { return company(); },
                            fallback: () => h('p', { class: 'text-ui-sm text-muted' },
                                () => locale.t('voice.manager.alone')
                            ),
                            children: () => h('ul', { class: 'divide-y divide-line rounded-panel border border-line bg-field' },
                                For({
                                    get each() { return others(); },
                                    key: (who) => who,
                                    children: (who) => h('li', { class: 'voice-peer', 'data-who': () => who() },
                                        VoicePeer({ get who() { return who(); } })
                                    )
                                })
                            )
                        })
                    )
                ]
            }),
            Panel({ stack: 'md', children: () => VoiceInputSettings() }),
            Panel({ stack: 'md', children: () => VoiceOutputSettings() })
        );
    });
}
