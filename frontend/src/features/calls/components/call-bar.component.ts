import { createSignal, createMemo, onMount, Show, h, componentScope } from 'azerothjs';

import Button from '../../../shared/ui/button.component.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import IconButton from '../../../shared/ui/icon-button.component.ts';
import { openCallView } from '../lib/call-view.ts';
import { runtime } from '../../../shared/lib/runtime.ts';
import { useCalls } from '../stores/calls.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { useRealtime } from '../../../shared/api/realtime.store.ts';
import { useVoice } from '../stores/voice.store.ts';
import { groupOfCall, heardIn, lastedOf, liveSaid, ticking, voiceChatSaid } from './said.ts';

/**
 * The live call across the top of every page the strips are drawn on (MS-D38): who it is with, or
 * the group whose voice chat it is, and for how long, pressed for the call's view, with the
 * microphone and the way out beside it. While it is drawn the call's card leaves the live call to it.
 */
export default function CallBar()
{
    return componentScope(() =>
    {
        const calls = useCalls();
        const locale = useLocale();
        const people = usePeople();
        const voice = useVoice();
        const realtime = useRealtime();
        const [now, setNow] = createSignal(runtime().clock.now());
        const call = createMemo(() => calls.current());
        const live = createMemo(() =>
        {
            const callNow = call();
            return callNow !== null && callNow.state === 'live';
        });
        const here = createMemo(() => calls.here());
        const grouped = createMemo(() =>
        {
            const callNow = call();
            return callNow !== null && callNow.kind === 'group';
        });
        const person = createMemo(() => call()?.person ?? '');
        const name = createMemo(() =>
        {
            const personNow = person();
            return grouped()
                ? groupOfCall(call()) ?? locale.t('call.voiceChat.action')
                : people.byHandle(personNow)?.displayName ?? personNow;
        });
        const heard = createMemo(() => heardIn(call(), here(), voice));
        const joining = createMemo(() => here() && voice.joining());
        const lasted = createMemo(() => lastedOf(call(), now(), realtime.toLocal));
        const status = createMemo(() =>
        {
            const hereNow = here();
            const lastedNow = lasted();
            return grouped()
                ? voiceChatSaid(hereNow, joining(), lastedNow, locale)
                : liveSaid(hereNow, heard(), lastedNow, locale);
        });
        const opens = createMemo(() => locale.t(grouped() ? 'call.voiceChat.openBar' : 'call.bar.open', { name: name() }));
        const leaves = createMemo(() => locale.t(grouped() ? 'call.voiceChat.leave' : 'call.hangUp'));
        const muted = createMemo(() => voice.muted());
        const id = createMemo(() => call()?.id ?? '');
        onMount(() => {
            const release = calls.bar();
            const stop = ticking((at) => setNow.set(at));

            return () =>
            {
                stop();
                release();
            };
        });

        return Show({
            get when() { return live(); },
            children: () => h('div',
                {
                    class: 'z-banner flex items-center gap-2 bg-live/15 px-3 py-1.5 text-ui-sm',
                    role: 'region',
                    'aria-label': () => locale.t('call.region'),
                    'data-call-bar': () => id()
                },
                h('button',
                    {
                        type: 'button',
                        class: 'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-control px-1 text-start',
                        'aria-haspopup': 'dialog',
                        'aria-label': () => opens(),
                        onClick: () => openCallView()
                    },
                    Icon({ name: 'call', get size() { return 16; }, class: 'shrink-0 text-live' }),
                    h('span', { class: 'min-w-0 truncate font-semibold text-text' }, h('bdi', {}, () => name())),
                    h('span', { class: 'shrink-0 text-live', 'data-call-bar-status': true }, () => status())
                ),
                Show({
                    get when() { return here(); },
                    children: () => h('span', { class: 'contents', 'data-call-bar-mute': true },
                        IconButton({
                            get icon() { return muted() ? 'voice-off' : 'voice'; },
                            get label() { return locale.t(muted() ? 'call.unmute' : 'call.mute'); },
                            variant: 'ghost',
                            get pressed() { return muted(); },
                            onClick: () => voice.toggleMute()
                        })
                    )
                }),
                h('span', { class: 'contents', 'data-call-bar-hang-up': true },
                    Button({
                        variant: 'destructive',
                        size: 'sm',
                        leading: 'hang-up',
                        onClick: () => void calls.hangUp(id()),
                        children: () => leaves()
                    })
                )
            )
        });
    });
}
