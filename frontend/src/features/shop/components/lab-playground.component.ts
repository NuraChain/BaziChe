import { untrack, createSignal, createMemo, onMount, createEffect, h, componentScope } from 'azerothjs';

import { momentOf, retune, STAGES, type TableMoment } from '../../../engine/looks/moments.ts';
import type { Collection } from '../../../engine/looks/table.ts';
import type { Voiced } from '../../../engine/core/sound-files.ts';
import { lazyVfx } from '../../../engine/core/vfx/lazy.ts';
import { useDevice } from '../../../shared/stores/device.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Select from '../../../shared/ui/select.component.ts';
import Slider from '../../../shared/ui/slider.component.ts';
import Toggle from '../../../shared/ui/switch.component.ts';

/** Every moment the tables play, once each, in the order their tables offer them. */
const MOMENTS = [...new Set(Object.values(STAGES).flat())];

/** How much of the stage a moment's place is across: a die or a square at a table, and a seat's whole corner for what rises from it. */
const PLACE_SHARE = 0.16;

const CORNER_SHARE = 0.5;

const CORNERED: readonly TableMoment[] = ['entrance', 'set', 'win'];

/** The device's own quality, or one the reader chose: the engine's own tiers. */
const QUALITIES = ['device', 'low', 'medium', 'high'] as const;

type Chosen = (typeof QUALITIES)[number];

const isChosen = (word: string): word is Chosen => (QUALITIES as readonly string[]).includes(word);

const isMoment = (word: string): word is TableMoment => (MOMENTS as readonly string[]).includes(word);

/**
 * The fitting room's playground: any moment a table plays a look at, played on a stage with the
 * engine's own numbers, each a factor over the moment as its table plays it; nothing it sets is kept.
 */
export default function LabPlayground(props: { collection: Collection; say: (voiced: Voiced) => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const device = useDevice();

        let stage: HTMLElement | null = null;
        let effects: ReturnType<typeof lazyVfx> | null = null;
        let made = '';
        const [moment, setMoment] = createSignal<TableMoment>('six');
        const [intensity, setIntensity] = createSignal(1);
        const [speed, setSpeed] = createSignal(1);
        const [density, setDensity] = createSignal(1);
        const [size, setSize] = createSignal(1);
        const [fixed, setFixed] = createSignal(false);
        const [seed, setSeed] = createSignal(1);
        const [quality, setQuality] = createSignal<Chosen>('device');
        const [still, setStill] = createSignal(false);
        const quiet = createMemo(() => still() || device.reducedMotion());
        const options = createMemo(() => MOMENTS.map((one) => ({ value: one, label: locale.t(`shop.lab.moment.${ one }`) })));
        const qualities = createMemo(() => QUALITIES.map((id) => ({ value: id, label: locale.t(`shop.lab.quality.${ id }`) })));
        const factor = (value: number) => locale.n(value, { style: 'percent', maximumFractionDigits: 0 });

        const remake = (collection: Collection, chosen: Chosen, stationary: boolean) =>
        {
            const shown = `${ collection }:${ chosen }:${ stationary }`;

            if (stage === null || shown === made)
            {
                return;
            }

            made = shown;
            effects?.dispose();
            effects = lazyVfx(stage, { quiet: () => stationary, quality: chosen === 'device' ? undefined : chosen });
        };

        const play = () =>
        {
            if (stage === null)
            {
                return;
            }

            const collection = props.collection;
            const across = stage.clientWidth * (CORNERED.includes(moment()) ? CORNER_SHARE : PLACE_SHARE);
            const place = { x: stage.clientWidth / 2 - across / 2, y: stage.clientHeight / 2 - across / 2, width: across, height: across };
            const played = retune(momentOf(moment(), collection, place), fixed() ? { intensity: intensity(), speed: speed(), density: density(), size: size(), seed: seed() } : { intensity: intensity(), speed: speed(), density: density(), size: size() });

            void effects?.play((vfx) =>
            {
                vfx.clear();
                vfx.signature(played.steps, played.at, played.tune);

                if (played.voice !== null)
                {
                    props.say(`${ collection }.${ played.voice }`);
                }
            });
        };

        const another = () =>
        {
            setSeed(__p => __p + (1));
            setFixed.set(true);
            play();
        };

        const reset = () =>
        {
            setIntensity.set(1);
            setSpeed.set(1);
            setDensity.set(1);
            setSize.set(1);
            setFixed.set(false);
            setQuality.set('device');
            setStill.set(false);
        };
        onMount(() => {
            untrack(() => remake(props.collection, quality(), quiet()));

            return () =>
            {
                effects?.dispose();
                effects = null;
            };
        });
        createEffect(() => {
            const collection = props.collection;
            const chosen = quality();
            const stationary = quiet();

            untrack(() => remake(collection, chosen, stationary));
        });

        return h('section',
            {
                class: 'rounded-panel border border-line bg-field p-3',
                'aria-labelledby': 'lab-playground',
                'data-lab-playground': () => props.collection
            },
            h('h3', { id: 'lab-playground', class: 'text-ui-md font-semibold' }, () => locale.t('shop.lab.playground')),
            h('p', { class: 'mt-1 text-ui-sm text-muted' }, () => locale.t('shop.lab.playgroundLead')),
            h('div',
                {
                    class: 'relative mt-3 aspect-[16/9] overflow-hidden rounded-tile border border-line bg-[radial-gradient(ellipse_at_50%_45%,var(--raised),var(--sunk)_70%)]',
                    'aria-hidden': 'true',
                    'data-lab-scene': 'playground',
                    ref: (element: HTMLDivElement) => stage = element
                }
            ),
            h('div', { class: 'mt-3 flex flex-wrap gap-2' },
                Button({
                    variant: 'primary',
                    leading: 'play',
                    get onClick() { return play; },
                    children: () => locale.t('shop.lab.play')
                }),
                Button({
                    variant: 'outline',
                    leading: 'dice',
                    get onClick() { return another; },
                    children: () => locale.t('shop.lab.knob.newSeed')
                }),
                Button({
                    variant: 'ghost',
                    leading: 'undo',
                    get onClick() { return reset; },
                    children: () => locale.t('shop.lab.reset')
                })
            ),
            h('div', { class: 'mt-4 grid grid-cols-1 gap-x-6 gap-y-4 @xl:grid-cols-2' },
                Select({
                    get label() { return locale.t('shop.lab.knob.moment'); },
                    get value() { return moment(); },
                    get options() { return options(); },
                    onChange: (word) => setMoment.set(isMoment(word) ? word : moment())
                }),
                Select({
                    get label() { return locale.t('shop.lab.knob.quality'); },
                    get value() { return quality(); },
                    get options() { return qualities(); },
                    onChange: (word) => setQuality.set(isChosen(word) ? word : quality())
                }),
                Slider({
                    get label() { return locale.t('shop.lab.knob.intensity'); },
                    get min() { return 0.25; },
                    get max() { return 3; },
                    get step() { return 0.05; },
                    get value() { return intensity(); },
                    get valueText() { return factor(intensity()); },
                    onChange: (value) => setIntensity.set(value)
                }),
                Slider({
                    get label() { return locale.t('shop.lab.knob.speed'); },
                    get min() { return 0.25; },
                    get max() { return 3; },
                    get step() { return 0.05; },
                    get value() { return speed(); },
                    get valueText() { return factor(speed()); },
                    onChange: (value) => setSpeed.set(value)
                }),
                Slider({
                    get label() { return locale.t('shop.lab.knob.density'); },
                    get min() { return 0.25; },
                    get max() { return 3; },
                    get step() { return 0.05; },
                    get value() { return density(); },
                    get valueText() { return factor(density()); },
                    onChange: (value) => setDensity.set(value)
                }),
                Slider({
                    get label() { return locale.t('shop.lab.knob.size'); },
                    get min() { return 0.25; },
                    get max() { return 3; },
                    get step() { return 0.05; },
                    get value() { return size(); },
                    get valueText() { return factor(size()); },
                    onChange: (value) => setSize.set(value)
                }),
                Toggle({
                    get checked() { return fixed(); },
                    get label() { return locale.t('shop.lab.knob.seed'); },
                    get description() { return locale.t('shop.lab.knob.seedHint'); },
                    onChange: (on) => setFixed.set(on)
                }),
                Toggle({
                    get checked() { return quiet(); },
                    get disabled() { return device.reducedMotion(); },
                    get label() { return locale.t('shop.lab.knob.still'); },
                    get description() { return locale.t('shop.lab.knob.stillHint'); },
                    onChange: (on) => setStill.set(on)
                })
            )
        );
    });
}
