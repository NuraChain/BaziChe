import { createMemo, h, Show, componentScope } from 'azerothjs';

import ConnectionBanner from './connection-banner.component.ts';
import LookingStrip from './looking-strip.component.ts';
import NoticeStrip from './notice-strip.component.ts';
import NotifyAskStrip from './notify-ask-strip.component.ts';
import { callBar } from '../../features/calls/stores/call-bar.ts';

export default function Strips()
{
    return componentScope(() =>
    {
        const calling = createMemo(() => callBar() !== null);

        return h('div', { class: 'contents' },
            Show({ get when() { return calling(); }, children: () => callBar()?.() ?? [] }),
            ConnectionBanner(),
            NoticeStrip(),
            NotifyAskStrip(),
            LookingStrip()
        );
    });
}
