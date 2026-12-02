import { h, componentScope } from 'azerothjs';

import { NURA_CHAIN } from '../../wallet/data/chain.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';

export default function ChainFaceFailed(props: { onRetry: () => void })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        return Panel({
            tone: 'danger',
            class: 'flex flex-col gap-3 @md:flex-row @md:items-center',
            children: () => [
                h('p', { class: 'flex flex-1 items-start gap-2 text-ui-sm text-text', role: 'alert' },
                    Icon({ name: 'alert', get size() { return 16; }, class: 'mt-0.5 shrink-0 text-danger' }),
                    h('span', {}, () => locale.t('profile.chainFailed', { chain: NURA_CHAIN.name }))
                ),
                Button({
                    variant: 'secondary',
                    size: 'sm',
                    leading: 'refresh',
                    class: 'self-start @md:self-auto',
                    onClick: () => props.onRetry(),
                    children: () => locale.t('common.retry')
                })
            ]
        });
    });
}
