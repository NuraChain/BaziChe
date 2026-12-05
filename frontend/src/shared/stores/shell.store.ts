import { createStore, createSignal, type Child, type Getter } from 'azerothjs';

export interface Leaving
{
    back(): void;
    replace(to: string): void;
}

export function leave(go: Leaving, depth: number, parent: string | undefined)
{
    if (depth > 0)
    {
        go.back();
        return;
    }
    go.replace(parent ?? '/app');
}

export interface Arrival
{
    key: string;
    fullPath: string;
    navigationKind: 'push' | 'replace' | 'pop';
    delta: number;
}

/**
 * What a page puts in the top bar: plain words, or words and then a name the bar sets apart in the
 * accent colour (the create page: "Create a table" and the game's name).
 */
export type BarTitle = string | { text: string; name: string };

export interface ShellApi
{
    depth: Getter<number>;
    arrive(location: Arrival): boolean;
    resetDepth(): void;
    title: Getter<BarTitle | null>;
    claimTitle(read: () => BarTitle): () => void;
    /** What the open page puts in the top bar beside its close button: icon buttons, drawn by the bar. */
    actions: Getter<(() => Child) | null>;
    claimActions(draw: () => Child): () => void;
    reset(): void;
}

export const useShell = createStore((): ShellApi =>
{
    const [depth, setDepth] = createSignal(0);
    const [claims, setClaims] = createSignal<Array<() => BarTitle>>([]);
    const [drawn, setDrawn] = createSignal<Array<() => Child>>([]);
    let seen = '';

    return {
        depth,
        arrive(location)
        {
            const entry = `${ location.key } ${ location.fullPath }`;
            const begun = seen !== '';

            if (entry === seen)
            {
                return false;
            }

            seen = entry;

            if (begun && location.navigationKind !== 'replace')
            {
                const step = location.navigationKind === 'push' ? 1 : (location.delta === 0 ? -1 : location.delta);

                setDepth((current) => Math.max(0, current + step));
            }

            return begun;
        },
        resetDepth: () => setDepth(0),
        title: () =>
        {
            const stack = claims();
            return stack.length === 0 ? null : stack[stack.length - 1]();
        },
        claimTitle: (read) =>
        {
            setClaims((current) => [...current, read]);
            return () => setClaims((current) => current.filter((claim) => claim !== read));
        },
        actions: () =>
        {
            const stack = drawn();
            return stack.length === 0 ? null : stack[stack.length - 1];
        },
        claimActions: (draw) =>
        {
            setDrawn((current) => [...current, draw]);
            return () => setDrawn((current) => current.filter((claim) => claim !== draw));
        },
        reset: () =>
        {
            seen = '';
            setDepth(0);
            setClaims([]);
            setDrawn([]);
        }
    };
});
