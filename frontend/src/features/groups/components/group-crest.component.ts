import { createMemo, h, Show, componentScope } from 'azerothjs';

import { crestOf } from '../data/crests.ts';
import Icon from '../../../shared/icons/icon.component.ts';

const BOX: Record<'sm' | 'md' | 'lg', string> = {
    sm: 'h-10 w-10 rounded-control',
    md: 'h-12 w-12 rounded-tile',
    lg: 'h-20 w-20 rounded-panel'
};

const GLYPH: Record<'sm' | 'md' | 'lg', number> = {
    sm: 18,
    md: 22,
    lg: 34
};

/** A group's mark: its photo when it has one, and its crest on its hue otherwise. */
export default function GroupCrest(props: { crest: string; hue: number; photo?: string; size?: 'sm' | 'md' | 'lg'; class?: string })
{
    return componentScope(() =>
    {
        const size = createMemo(() => props.size ?? 'md');
        const source = createMemo(() => props.photo ?? '');
        const pictured = createMemo(() => source() !== '');

        return h('span',
            {
                'aria-hidden': 'true',
                class: () => [
            'relative flex shrink-0 items-center justify-center overflow-hidden border border-line',
            BOX[size()],
            props.class ?? ''
        ].filter(Boolean).join(' '),
                style: () => `--hue: ${ props.hue }`,
                'data-photo': () => pictured() ? '' : undefined
            },
            h('span',
                {
                    class: 'absolute inset-0',
                    style: 'background: linear-gradient(145deg, color-mix(in oklab, hsl(var(--hue) 62% 52%) 28%, var(--raised)), var(--raised))'
                }
            ),
            Show({
                get when() { return pictured(); },
                fallback: () => h('span',
                    { class: 'relative', style: 'color: color-mix(in oklab, hsl(var(--hue) 70% 62%) 78%, var(--text))' },
                    Icon({ get name() { return crestOf(props.crest); }, get size() { return GLYPH[size()]; } })
                ),
                children: () => h('img',
                    {
                        alt: '',
                        draggable: 'false',
                        class: 'absolute inset-0 h-full w-full object-cover',
                        src: () => source()
                    }
                )
            })
        );
    });
}
