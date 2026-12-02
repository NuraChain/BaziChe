import { useNavigate, createSignal, createEffect, h, componentScope } from 'azerothjs';

import { paintMarkdown } from '../lib/markdown-dom.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';

export default function RichText(props: { text: string; mine?: boolean; reserve?: string; trail?: boolean; class?: string })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const { navigate } = useNavigate();

        const open = (handle: string) => navigate(`/app/people/${ encodeURIComponent(handle) }`);
        const [host, setHost] = createSignal(null as HTMLElement | null);
        createEffect(() => {
            const target = host();
            const text = props.text;
            const spoiler = locale.t('chat.spoiler');
            const dir = locale.dir();
            const reserve = props.reserve;
            const mine = props.mine === true;
            const trail = props.trail === true;

            if (target !== null)
            {
                paintMarkdown(target, text, { spoiler, mine, dir, open, trail, ...(reserve === undefined ? {} : { reserve }) });
            }
        });

        return h('span',
            {
                ref: (element: HTMLSpanElement) => setHost.set(element),
                class: () => [ 'flex min-w-0 flex-col gap-1', props.class ?? '' ].filter(Boolean).join(' ')
            }
        );
    });
}
