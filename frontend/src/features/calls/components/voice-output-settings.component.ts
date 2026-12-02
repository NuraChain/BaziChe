import { createMemo, h, Show, componentScope } from 'azerothjs';

import Segmented from '../../../shared/ui/segmented.component.ts';
import Select from '../../../shared/ui/select.component.ts';
import Slider from '../../../shared/ui/slider.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useSettings, type VoiceQuality } from '../../account/stores/settings.store.ts';
import { BITRATES, useVoice } from '../stores/voice.store.ts';

export default function VoiceOutputSettings()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const settings = useSettings();
        const voice = useVoice();
        const current = createMemo(() => settings.settings());
        const speakers = createMemo(() => voice.outputs().map((one, index) => ({ value: one.id, label: one.label === '' ? locale.t('voice.deviceUnnamed', { n: locale.n(index + 1) }) : one.label })));
        const pickSpeaker = createMemo(() => voice.canPickSpeaker() && speakers().length > 0);
        const rate = createMemo(() => locale.n(BITRATES[current().voiceQuality] / 1000));

        return h('div', { class: 'flex flex-col gap-4' },
            h('h3', { class: 'label text-ui-sm text-text' }, () => locale.t('voice.section.output')),
            Show({
                get when() { return pickSpeaker(); },
                children: () => Select({
                    get label() { return locale.t('voice.speaker'); },
                    get value() { return current().voiceSpeaker; },
                    get options() { return [{ value: '', label: locale.t('voice.deviceDefault') }, ...speakers()]; },
                    class: 'max-w-md',
                    onChange: (value) => voice.useSpeaker(value)
                })
            }),
            Slider({
                get value() { return current().voiceVolume; },
                get min() { return 0; },
                get max() { return 2; },
                get step() { return 0.05; },
                get ticks() { return [0, 1, 2]; },
                get label() { return locale.t('voice.volume'); },
                get hint() { return locale.t('voice.volumeHint'); },
                get valueText() { return locale.n(current().voiceVolume, { style: 'percent' }); },
                class: 'max-w-md',
                onChange: (value) =>
                {
                    settings.update({ voiceVolume: value });
                    voice.applyVolume();
                }
            }),
            h('div', { class: 'flex flex-col gap-2' },
                h('span', { class: 'text-ui-md font-semibold text-text' }, () => locale.t('voice.quality')),
                Segmented({
                    get items()
                    {
                        return [
                            { id: 'standard', label: locale.t('voice.quality.standard') },
                            { id: 'high', label: locale.t('voice.quality.high') },
                            { id: 'best', label: locale.t('voice.quality.best') }
                        ];
                    },
                    get value() { return current().voiceQuality; },
                    get label() { return locale.t('voice.quality'); },
                    get block() { return true; },
                    class: 'max-w-md',
                    onChange: (id) =>
                    {
                        settings.update({ voiceQuality: id as VoiceQuality });
                        voice.tune();
                    }
                }),
                h('p', { class: 'text-ui-xs text-muted' }, () => locale.t('voice.qualityHint', { rate: rate() }))
            )
        );
    });
}
