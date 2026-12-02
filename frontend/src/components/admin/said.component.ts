import { h, For, componentScope } from 'azerothjs';

export interface SaidPart
{
    at: number;
    text: string;
    handle: boolean;
}

export default function Said(props: { parts: SaidPart[] })
{
    return componentScope(() =>
    {
        return h('span', {},
            For({
                get each() { return props.parts; },
                key: (part) => part.at,
                children: (part) => h('span', { dir: () => part().handle ? 'ltr' : undefined }, () => part().text)
            })
        );
    });
}
