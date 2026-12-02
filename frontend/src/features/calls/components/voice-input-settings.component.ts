import { createMemo, createSignal, onMount, h, Show, componentScope } from 'azerothjs';

import Button from '../../../shared/ui/button.component.ts';
import Segmented from '../../../shared/ui/segmented.component.ts';
import Select from '../../../shared/ui/select.component.ts';
import Slider from '../../../shared/ui/slider.component.ts';
import Toggle from '../../../shared/ui/switch.component.ts';
import VoiceMeter, { METER_FLOOR } from './voice-meter.component.ts';
import { RESERVED_KEYS, keyName } from '../lib/talk-key.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSettings, type VoiceNoise } from '../../account/stores/settings.store.ts';
import { useVoice } from '../stores/voice.store.ts';

export default function VoiceInputSettings()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const settings = useSettings();
        const voice = useVoice();
        const current = createMemo(() => settings.settings());
        const mics = createMemo(() => voice.inputs().map((one, index) => ({ value: one.id, label: one.label === '' ? locale.t('voice.deviceUnnamed', { n: locale.n(index + 1) }) : one.label })));
        const unnamed = createMemo(() => voice.inputs().length === 0 || voice.inputs().some((one) => one.label === ''));
        const pushing = createMemo(() => current().voicePushToTalk);
        const auto = createMemo(() => current().voiceAuto);
        const inCall = createMemo(() => voice.table() !== null);
        const testing = createMemo(() => voice.testing());
        const fault = createMemo(() => voice.testFault());
        const faulted = createMemo(() => fault() !== null);
        const faultSays = createMemo(() =>
        {
            const faultNow = fault();
            return faultNow === null ? '' : locale.t(`voice.testFault.${ faultNow }`);
        });
        const fallen = createMemo(() => current().voiceNoise === 'strong' && voice.suppression() === 'standard');
        const noiseHint = createMemo(() => locale.t(`voice.noiseHint.${ current().voiceNoise }`));
        const tune = (patch: Parameters<typeof settings.update>[0]) =>
        {
            settings.update(patch);
            voice.tune();
        };

        const reprocess = (patch: Parameters<typeof settings.update>[0]) =>
        {
            settings.update(patch);
            void voice.reprocess();
        };
        const [binding, setBinding] = createSignal(false);
        let unbind: (() => void) | null = null;

        const bindKey = () =>
        {
            if (binding())
            {
                unbind?.();
                return;
            }

            setBinding.set(true);

            const heard = (event: KeyboardEvent) =>
            {
                if (event.code === 'Tab')
                {
                    return;
                }

                event.preventDefault();
                event.stopPropagation();

                if (event.code !== 'Escape' && !RESERVED_KEYS.has(event.code) && event.code !== '')
                {
                    settings.update({ voiceTalkKey: event.code });
                }

                if (event.code === 'Escape' || !RESERVED_KEYS.has(event.code))
                {
                    unbind?.();
                }
            };

            window.addEventListener('keydown', heard, true);

            unbind = () =>
            {
                window.removeEventListener('keydown', heard, true);
                unbind = null;
                setBinding.set(false);
            };
        };
        onMount(() => {
            return () =>
            {
                unbind?.();
                voice.stopTest();
            };
        });

        return h('div', { class: 'flex flex-col gap-5' },
            h('div', { class: 'flex flex-col gap-4' },
                h('h3', { class: 'label text-ui-sm text-text' }, () => locale.t('voice.section.input')),
                Select({
                    get label() { return locale.t('voice.mic'); },
                    get value() { return current().voiceMic; },
                    get options() { return [{ value: '', label: locale.t('voice.deviceDefault') }, ...mics()]; },
                    class: 'max-w-md',
                    onChange: (value) => void voice.useMic(value)
                }),
                Show({
                    get when() { return unnamed(); },
                    children: () => h('p', { class: 'text-ui-xs text-muted' }, () => locale.t('voice.devicesHint'))
                }),
                Slider({
                    get value() { return current().voiceInput; },
                    get min() { return 0; },
                    get max() { return 2; },
                    get step() { return 0.05; },
                    get ticks() { return [0, 1, 2]; },
                    get label() { return locale.t('voice.inputVolume'); },
                    get hint() { return locale.t('voice.inputVolumeHint'); },
                    get valueText() { return locale.n(current().voiceInput, { style: 'percent' }); },
                    class: 'max-w-md',
                    onChange: (value) => tune({ voiceInput: value })
                }),
                h('div', { class: 'flex max-w-md flex-col gap-2' },
                    h('span', { class: 'text-ui-sm font-semibold text-text' }, () => locale.t('voice.level')),
                    VoiceMeter({
                        get reading() { return voice.reading(); },
                        get label() { return locale.t('voice.level'); },
                        get idle() { return locale.t('voice.levelIdle'); }
                    }),
                    Show({
                        get when() { return inCall(); },
                        fallback: () => h('div', { class: 'flex flex-col items-start gap-1.5' },
                            Button({
                                get variant() { return testing() ? 'primary' : 'outline'; },
                                size: 'sm',
                                leading: 'voice',
                                onClick: () => testing() ? voice.stopTest() : void voice.startTest(),
                                children: () => locale.t(testing() ? 'voice.testStop' : 'voice.test')
                            }),
                            h('p', { class: 'text-ui-xs text-faint' }, () => locale.t('voice.testHint')),
                            Show({
                                get when() { return faulted(); },
                                children: () => h('p', { class: 'text-ui-xs text-danger', role: 'alert' },
                                    () => faultSays()
                                )
                            })
                        ),
                        children: () => h('p', { class: 'text-ui-xs text-faint' }, () => locale.t('voice.testInCall'))
                    })
                )
            ),
            h('div', { class: 'flex flex-col gap-4 border-t border-line pt-4' },
                h('h3', { class: 'label text-ui-sm text-text' }, () => locale.t('voice.section.mode')),
                Segmented({
                    get items()
                    {
                        return [
                            { id: 'voice', label: locale.t('voice.mode.voice') },
                            { id: 'push', label: locale.t('voice.pushToTalk') }
                        ];
                    },
                    get value() { return pushing() ? 'push' : 'voice'; },
                    get label() { return locale.t('voice.section.mode'); },
                    get block() { return true; },
                    class: 'max-w-md',
                    onChange: (id) => tune({ voicePushToTalk: id === 'push' })
                }),
                Show({
                    get when() { return pushing(); },
                    fallback: () => h('div', { class: 'flex flex-col gap-3' },
                        Toggle({
                            get checked() { return auto(); },
                            get label() { return locale.t('voice.auto'); },
                            get description() { return locale.t('voice.autoHint'); },
                            onChange: (checked) => tune({ voiceAuto: checked })
                        }),
                        Show({
                            get when() { return !auto(); },
                            children: () => Slider({
                                get value() { return current().voiceThreshold; },
                                get min() { return METER_FLOOR; },
                                get max() { return 0; },
                                get step() { return 1; },
                                get label() { return locale.t('voice.sensitivity'); },
                                get hint() { return locale.t('voice.sensitivityHint'); },
                                get unit() { return locale.t('voice.unit.db'); },
                                class: 'max-w-md',
                                onChange: (value) => tune({ voiceThreshold: value })
                            })
                        })
                    ),
                    children: () => h('div', { class: 'flex flex-col gap-3' },
                        h('p', { class: 'text-ui-sm text-muted' },
                            () => locale.t('voice.pushToTalkHint', { key: keyName(current().voiceTalkKey) })
                        ),
                        h('div', { class: 'flex flex-wrap items-center gap-3 coarse:hidden' },
                            h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                                h('span', { class: 'text-ui-sm font-semibold text-text' },
                                    () => locale.t('voice.talkKey')
                                ),
                                h('span', { class: 'text-ui-xs text-muted' }, () => locale.t('voice.talkKeyHint'))
                            ),
                            h('kbd',
                                {
                                    class: 'tally flex h-9 min-w-9 items-center justify-center rounded-control border border-line-strong bg-sunk px-2.5 font-sans text-ui-sm font-semibold text-text'
                                },
                                () => keyName(current().voiceTalkKey)
                            ),
                            Button({
                                get variant() { return binding() ? 'primary' : 'outline'; },
                                size: 'sm',
                                onClick: () => bindKey(),
                                children: () => locale.t(binding() ? 'voice.talkKeyListening' : 'voice.talkKeyChange')
                            })
                        ),
                        Slider({
                            get value() { return current().voiceRelease; },
                            get min() { return 0; },
                            get max() { return 1000; },
                            get step() { return 20; },
                            get label() { return locale.t('voice.release'); },
                            get hint() { return locale.t('voice.releaseHint'); },
                            get unit() { return locale.t('voice.unit.ms'); },
                            class: 'max-w-md',
                            onChange: (value) => tune({ voiceRelease: value })
                        })
                    )
                })
            ),
            h('div', { class: 'flex flex-col gap-4 border-t border-line pt-4' },
                h('h3', { class: 'label text-ui-sm text-text' }, () => locale.t('voice.section.processing')),
                h('div', { class: 'flex flex-col gap-2' },
                    h('span', { class: 'text-ui-md font-semibold text-text' }, () => locale.t('voice.noise')),
                    Segmented({
                        get items()
                        {
                            return [
                                { id: 'off', label: locale.t('voice.noise.off') },
                                { id: 'standard', label: locale.t('voice.noise.standard') },
                                { id: 'strong', label: locale.t('voice.noise.strong') }
                            ];
                        },
                        get value() { return current().voiceNoise; },
                        get label() { return locale.t('voice.noise'); },
                        get block() { return true; },
                        class: 'max-w-md',
                        onChange: (id) => reprocess({ voiceNoise: id as VoiceNoise })
                    }),
                    h('p', { class: 'text-ui-xs text-muted' }, () => noiseHint()),
                    Show({
                        get when() { return fallen(); },
                        children: () => h('p', { class: 'text-ui-xs text-gold' }, () => locale.t('voice.noiseFallback'))
                    })
                ),
                Toggle({
                    get checked() { return current().voiceEcho; },
                    get label() { return locale.t('voice.echo'); },
                    get description() { return locale.t('voice.echoHint'); },
                    onChange: (checked) => reprocess({ voiceEcho: checked })
                }),
                Toggle({
                    get checked() { return current().voiceAgc; },
                    get label() { return locale.t('voice.agc'); },
                    get description() { return locale.t('voice.agcHint'); },
                    onChange: (checked) => reprocess({ voiceAgc: checked })
                })
            )
        );
    });
}
