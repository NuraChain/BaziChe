import { useNavigate, createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import type { ChannelSummary } from '../../../shared/api/api.ts';
import { CHANNEL_BIO_MOST, CHANNEL_NAME_LEAST, CHANNEL_NAME_MOST } from '../../../../../backend/src/contract.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { shrinkPicture } from '../../../shared/lib/picture.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useChannels } from '../stores/channels.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Button from '../../../shared/ui/button.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import Segmented from '../../../shared/ui/segmented.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';
import ChannelFace from './channel-face.component.ts';

/**
 * A channel's face, made or changed: its photo (shrunk as a profile picture is, then uploaded the
 * same way), its name, its bio and who may find it. Made, the reader is taken to it.
 */
export default function ChannelForm(props: OverlayProps & { channel?: ChannelSummary })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const channels = useChannels();
        const account = useAccount();
        const toasts = useToasts();
        const { navigate } = useNavigate();
        const [name, setName] = createSignal(props.channel?.name ?? '');
        const [bio, setBio] = createSignal(props.channel?.bio ?? '');
        const [privacy, setPrivacy] = createSignal((props.channel?.privacy ?? 'public') as 'public' | 'private');
        /** The address the photo is kept at, '' for none; a photo picked and not yet uploaded is `picked`. */
        const [photo, setPhoto] = createSignal(props.channel?.photo ?? '');
        const [picked, setPicked] = createSignal('');
        const [preview, setPreview] = createSignal(props.channel?.photo ?? '');
        const [refused, setRefused] = createSignal('');
        const [busy, setBusy] = createSignal(false);
        let picker: HTMLInputElement | null = null;
        const editing = createMemo(() => props.channel !== undefined);
        const named = createMemo(() =>
        {
            const nameNow = name();
            return nameNow.trim().length >= CHANNEL_NAME_LEAST && nameNow.trim().length <= CHANNEL_NAME_MOST;
        });
        const choose = async (file: File | undefined) =>
        {
            if (file === undefined)
            {
                return;
            }

            setRefused.set('');

            try
            {
                const shrunk = await shrinkPicture(file);

                setPicked.set(shrunk.data);
                setPreview.set(shrunk.preview);
            }
            catch
            {
                setRefused.set(locale.t('profile.pictureFailed'));
            }
        };

        const clear = () =>
        {
            setPhoto.set('');
            setPicked.set('');
            setPreview.set('');
        };

        const save = async () =>
        {
            if (busy() || !named())
            {
                return;
            }

            setBusy.set(true);

            try
            {
                const kept = picked() === '' ? photo() : await account.uploadAvatar(picked());
                const draft = { name: name().trim(), bio: bio().trim(), photo: kept, privacy: privacy() };
                const saved = props.channel === undefined ? await channels.create(draft) : await channels.edit(props.channel.slug, draft);

                props.close(saved);

                if (props.channel === undefined)
                {
                    navigate(`/app/channels/${ encodeURIComponent(saved.slug) }`);
                }
            }
            catch (error)
            {
                toasts.show({ kind: 'warning', text: locale.t(whyFailed(error)) });
            }
            finally
            {
                setBusy.set(false);
            }
        };

        return h('form',
            {
                class: 'flex flex-col gap-4 p-5',
                'data-channel-form': true,
                onSubmit: (event: SubmitEvent) =>
                {
                    event.preventDefault();
                    void save();
                }
            },
            SheetHeader({
                get title() { return locale.t(editing() ? 'channels.edit' : 'channels.new'); },
                get lead() { return editing() ? undefined : locale.t('channels.newLead'); },
                onClose: () => props.close()
            }),
            h('div', { class: 'flex items-center gap-4' },
                ChannelFace({
                    get name()
                    {
                        const nameNow = name();
                        return nameNow === '' ? '?' : nameNow;
                    },
                    get photo()
                    {
                        const previewNow = preview();
                        return previewNow === '' ? undefined : previewNow;
                    },
                    get seed() { return props.channel?.slug ?? name(); },
                    size: 'lg'
                }),
                h('div', { class: 'flex flex-wrap gap-2' },
                    Button({
                        variant: 'secondary',
                        size: 'sm',
                        leading: 'image',
                        onClick: () => picker?.click(),
                        children: () => locale.t('channels.photo')
                    }),
                    Show({
                        get when() { return preview() !== ''; },
                        children: () => Button({
                            variant: 'ghost',
                            size: 'sm',
                            get onClick() { return clear; },
                            children: () => locale.t('channels.photoRemove')
                        })
                    }),
                    h('input',
                        {
                            type: 'file',
                            accept: 'image/png,image/jpeg,image/webp',
                            class: 'hidden',
                            tabindex: '-1',
                            'aria-hidden': 'true',
                            ref: (element: HTMLInputElement) => picker = element,
                            onChange: (event: Event) =>
                            {
                                const input = event.currentTarget as HTMLInputElement;
                                void choose(input.files?.[0]);
                                input.value = '';
                            }
                        }
                    )
                )
            ),
            Show({
                get when() { return refused() !== ''; },
                children: () => h('p', { class: 'text-ui-sm text-danger', role: 'alert' }, () => refused())
            }),
            Field({
                id: 'channel-name',
                get label() { return locale.t('channels.name'); },
                children: () => Input({
                    id: 'channel-name',
                    get value() { return name(); },
                    onInput: (value) => setName.set(value),
                    get maxlength() { return CHANNEL_NAME_MOST; },
                    get placeholder() { return locale.t('channels.namePlaceholder'); }
                })
            }),
            Field({
                id: 'channel-bio',
                get label() { return locale.t('channels.bio'); },
                optional: true,
                children: () => TextArea({
                    id: 'channel-bio',
                    get value() { return bio(); },
                    onInput: (value) => setBio.set(value),
                    get maxlength() { return CHANNEL_BIO_MOST; },
                    get placeholder() { return locale.t('channels.bioPlaceholder'); },
                    get label() { return locale.t('channels.bio'); }
                })
            }),
            Segmented({
                get value() { return privacy(); },
                get label() { return locale.t('channels.privacy'); },
                get items()
                {
                    return [
                        { id: 'public', label: locale.t('channels.public') },
                        { id: 'private', label: locale.t('channels.private') }
                    ];
                },
                onChange: (value) => setPrivacy.set(value as 'public' | 'private')
            }),
            h('p', { class: '-mt-2 text-ui-xs text-muted' },
                () => locale.t(privacy() === 'public' ? 'channels.publicLead' : 'channels.privateLead')
            ),
            Button({
                variant: 'primary',
                block: true,
                submit: true,
                get disabled() { return !named() || busy(); },
                get loading() { return busy(); },
                children: () => locale.t(editing() ? 'channels.save' : 'channels.create')
            })
        );
    });
}
