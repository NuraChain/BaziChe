import { createMemo, createSignal, h, Show, componentScope } from 'azerothjs';

import { frameOf } from '../../game/looks/frames.ts';
import { AVATAR_DOT, AVATAR_SIZE, type AvatarSize } from './variants.ts';

export type Presence = 'online' | 'away' | 'offline' | null;

export function initialsOf(name: string)
{
    const trimmed = name.trim();
    if (/^0x/i.test(trimmed))
    {
        return trimmed.slice(2, 4).toUpperCase();
    }
    const parts = trimmed.split(/\s+/).filter(Boolean);
    if (parts.length === 0)
    {
        return '?';
    }
    if (parts.length === 1)
    {
        return parts[0].slice(0, 1).toUpperCase();
    }
    return (parts[0].slice(0, 1) + parts[parts.length - 1].slice(0, 1)).toUpperCase();
}

export interface Facade
{
    displayName: string;
    hue: number;
    avatar?: string | undefined;

    /** The decoration its owner wears, drawn round the picture wherever it is shown. */
    deco?: string | undefined;
}

export default function Avatar(props: {
    person: Facade | null;
    size?: AvatarSize;
    presence?: Presence;
    ring?: boolean;
    ringOn?: 'field' | 'void';
    class?: string;
})
{
    return componentScope(() =>
    {
        const size = createMemo(() => props.size ?? 'md');
        const name = createMemo(() => props.person === null ? '' : props.person.displayName);
        const hue = createMemo(() => props.person === null ? 200 : props.person.hue);
        const picture = createMemo(() => props.person?.avatar ?? '');
        const frame = createMemo(() => frameOf(props.person?.deco) ?? undefined);
        const [broken, setBroken] = createSignal('');
        const dotClass = createMemo(() => props.presence === 'online'
            ? 'bg-live'
            : (props.presence === 'away' ? 'bg-gold' : 'bg-faint'));
        const ringClass = createMemo(() => props.ringOn === 'void' ? 'ring-void' : 'ring-field');
        const dotted = createMemo(() => props.presence !== undefined && props.presence !== null);

        return h('span',
            {
                role: 'img',
                class: () => [
            'relative inline-flex shrink-0 select-none items-center justify-center overflow-visible rounded-full align-middle font-semibold text-text',
            AVATAR_SIZE[size()],
            props.ring === true ? 'ring-2 ring-accent ring-offset-2 ring-offset-field' : '',
            props.class ?? ''
        ].filter(Boolean).join(' '),
                style: () => `--hue: ${ hue() }`,
                'data-deco': () => frame(),
                'aria-label': () => name()
            },
            h('span',
                {
                    class: 'flex h-full w-full items-center justify-center overflow-hidden rounded-full',
                    style: 'background: color-mix(in oklab, hsl(var(--hue) 52% 38%) var(--avatar-tint), var(--field))'
                },
                Show({
                    get when()
                    {
                        const pictureNow = picture();
                        return pictureNow !== '' && pictureNow !== broken();
                    },
                    fallback: () => h('span', { 'aria-hidden': 'true' }, () => initialsOf(name())),
                    children: () => h('img',
                        {
                            alt: '',
                            class: 'h-full w-full object-cover',
                            loading: 'lazy',
                            decoding: 'async',
                            src: () => picture(),
                            onError: () => setBroken.set(picture())
                        }
                    )
                })
            ),
            Show({
                get when() { return dotted(); },
                children: () => h('span',
                    {
                        'aria-hidden': 'true',
                        class: () => [
                            'absolute -bottom-0.5 -end-0.5 z-[2] rounded-full',
                            ringClass(),
                            AVATAR_DOT[size()],
                            dotClass()
                        ].join(' ')
                    }
                )
            })
        );
    });
}
