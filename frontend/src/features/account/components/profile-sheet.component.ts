import { createSignal, createMemo, h, Show, componentScope } from 'azerothjs';

import { checkHandle, normalizeHandle, type HandleRefusal } from '../../../../../backend/src/contract.ts';
import { ApiError } from '../../../shared/api/api.ts';
import { NURA_CHAIN } from '../../wallet/data/chain.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { describedBy, focusFirstInvalid, refusedFields } from '../../../shared/lib/form.ts';
import { shrinkPicture } from '../../../shared/lib/picture.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useAccount } from '../stores/account.store.ts';
import { PUBLISH_COPY, useChain } from '../../wallet/stores/chain.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import TextArea from '../../../shared/ui/text-area.component.ts';
import SheetHeader from '../../../shared/ui/sheet-header.component.ts';

/** The column bounds, stated in `schemas.ts` and repeated here so the box stops before the server does. */
const NAME_MAX = 40;
const BIO_MAX = 240;
const HANDLE_MAX = 32;

const HANDLE_WORDS: Readonly<Record<HandleRefusal, MessageKey>> = {
    'too-short': 'profile.handleShape',
    'too-long': 'profile.handleShape',
    'bad-shape': 'profile.handleShape',
    reserved: 'profile.handleReserved'
};

/** What the server said about a field, held while the field still says what it was told about. */
interface Said
{
    value: string;
    key: MessageKey;
}

/**
 * The things about an account that are its own to write.
 *
 * The @handle is CLAIMED on this server against a unique index and can come back refused, so it
 * goes first and a refusal leaves everything else unwritten with the value still in the box. The
 * name, the picture and the bio are then stored here and, on a deployment with a registry,
 * written to the person's Nura Profile by their own wallet - and the sheet says which of those
 * happened, because "saved" when the chain said no is the complaint this answers.
 *
 * A field is checked once the reader has left it changed, or pressed Save, and from then on as
 * they type, so a fix is seen the moment it is made. Save is never greyed out: pressed with
 * something wrong it takes the keyboard to the first field that is, and says why there.
 *
 * What is deliberately NOT here: anything to buy or earn. A profile effect somebody can unlock is
 * a claim about an economy this product does not have - no inventory, no balance, nothing that
 * grants one - and the same judgement that removed the invented levels and the provably-fair
 * badge applies to a shop with nothing behind it.
 */
export default function ProfileSheet(props: OverlayProps & { only?: 'picture' })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const account = useAccount();
        const chain = useChain();
        const toasts = useToasts();

        const current = account.user();
        const [displayName, setDisplayName] = createSignal(current?.displayName ?? '');
        const [handle, setHandle] = createSignal(current?.handle ?? '');
        const [bio, setBio] = createSignal(current?.bio ?? '');
        const [picture, setPicture] = createSignal(current?.avatar ?? '');
        const [picked, setPicked] = createSignal('');
        const [preview, setPreview] = createSignal('');
        const [busy, setBusy] = createSignal(false);
        const [publishing, setPublishing] = createSignal(false);
        const [pictureRefusal, setPictureRefusal] = createSignal('');
        const [tried, setTried] = createSignal(false);
        const [handleLeft, setHandleLeft] = createSignal(false);
        const [nameLeft, setNameLeft] = createSignal(false);
        const [handleSaid, setHandleSaid] = createSignal(null as Said | null);
        const [nameSaid, setNameSaid] = createSignal(null as Said | null);
        const [bioSaid, setBioSaid] = createSignal(null as Said | null);
        const [failure, setFailure] = createSignal(null as MessageKey | null);
        let sheet: HTMLElement | null = null;
        let chooser: HTMLInputElement | null = null;
        const pictureOnly = createMemo(() => props.only === 'picture');
        const trimmedName = createMemo(() => displayName().trim());
        const changedHandle = createMemo(() => normalizeHandle(handle()) !== normalizeHandle(current?.handle ?? ''));
        const handleWrong = createMemo(() => changedHandle() ? checkHandle(handle()) : null);
        const handleKey = createMemo(() => { const handleSaidNow = handleSaid(); const handleWrongNow = handleWrong(); return handleSaidNow !== null && normalizeHandle(handle()) === handleSaidNow.value
            ? handleSaidNow.key
            : handleWrongNow === null ? null : HANDLE_WORDS[handleWrongNow]; });
        const nameKey = createMemo(() => { const nameSaidNow = nameSaid(); return trimmedName() === ''
            ? 'profile.nameMissing'
            : nameSaidNow !== null && displayName() === nameSaidNow.value ? nameSaidNow.key : null; });
        const bioKey = createMemo(() =>
        {
            const bioSaidNow = bioSaid();
            return bioSaidNow !== null && bio() === bioSaidNow.value ? bioSaidNow.key : null;
        });
        const handleError = createMemo(() =>
        {
            const handleKeyNow = handleKey();
            return handleKeyNow !== null && (tried() || handleLeft()) ? locale.t(handleKeyNow) : null;
        });
        const nameError = createMemo(() =>
        {
            const nameKeyNow = nameKey();
            return nameKeyNow !== null && (tried() || nameLeft()) ? locale.t(nameKeyNow) : null;
        });
        const bioError = createMemo(() =>
        {
            const bioKeyNow = bioKey();
            return bioKeyNow === null ? null : locale.t(bioKeyNow);
        });
        const blocked = createMemo(() => !pictureOnly() && (handleWrong() !== null || trimmedName() === ''));
        const failed = createMemo(() => failure() !== null);
        const failureWords = createMemo(() =>
        {
            const failureNow = failure();
            return failureNow === null ? '' : locale.t(failureNow);
        });
        const changedOnChain = createMemo(() => trimmedName() !== (current?.displayName ?? '')
            || bio().trim() !== (current?.bio ?? '')
            || picked() !== ''
            || picture() !== (current?.avatar ?? ''));
        const lead = createMemo(() => chain.configured() ? 'profile.leadChain' : 'profile.lead');
        const face = createMemo(() => { const trimmedNameNow = trimmedName(); const previewNow = preview(); return ({
            displayName: trimmedNameNow === '' ? (current?.displayName ?? '') : trimmedNameNow,
            hue: current?.hue ?? 200,
            avatar: previewNow !== '' ? previewNow : picture()
        }); });
        const choose = async (file: File | undefined) =>
        {
            if (file === undefined)
            {
                return;
            }

            setPictureRefusal.set('');
            try
            {
                const shrunk = await shrinkPicture(file);
                setPicked.set(shrunk.data);
                setPreview.set(shrunk.preview);
            }
            catch
            {
                setPictureRefusal.set(locale.t('profile.pictureFailed'));
            }
        };

        const remove = () =>
        {
            setPicture.set('');
            setPicked.set('');
            setPreview.set('');
            setPictureRefusal.set('');
        };

        const finish = (kind: 'success' | 'warning', text: string) =>
        {
            setBusy.set(false);
            setPublishing.set(false);
            toasts.show({ kind, text });
            props.close(true);
        };

        /**
         * Puts a refusal where it belongs: a picture the server would not keep under the picture, a
         * handle it would not give under the handle, a name or a bio it would not store under that box,
         * and anything else - no connection, a server that failed - once, above the buttons.
         */
        const refused = (step: 'picture' | 'handle' | 'profile', error: unknown) =>
        {
            if (step === 'picture')
            {
                setPictureRefusal.set(locale.t(whyFailed(error, 'profile.pictureFailed')));
                return;
            }

            const fields = refusedFields(error);

            if (step === 'handle' && error instanceof ApiError && (error.status === 409 || error.status === 400 || error.status === 422))
            {
                setHandleSaid.set({
                    value: normalizeHandle(handle()),
                    key: error.status === 409 ? 'profile.handleTaken' : fields.get('handle') ?? 'profile.handleShape'
                });
                return;
            }

            const name = fields.get('displayName');
            const words = fields.get('bio');

            if (step === 'profile' && !pictureOnly() && (name !== undefined || words !== undefined))
            {
                setNameSaid.set(name === undefined ? null : { value: displayName(), key: name });
                setBioSaid.set(words === undefined ? null : { value: bio(), key: words });
                return;
            }

            setFailure.set(whyFailed(error));
        };

        const save = async () =>
        {
            if (busy())
            {
                return;
            }

            setTried.set(true);
            setFailure.set(null);

            if (blocked())
            {
                focusFirstInvalid(sheet);
                return;
            }

            setBusy.set(true);
            let step: 'picture' | 'handle' | 'profile' = 'picture';

            try
            {
                if (picked() !== '')
                {
                    setPicture.set(await account.uploadAvatar(picked()));
                    setPicked.set('');
                }

                step = 'handle';
                if (changedHandle())
                {
                    await account.claimHandle(handle().trim());
                }

                step = 'profile';
                await account.setProfile({ displayName: trimmedName(), bio: bio().trim(), avatar: picture() });
            }
            catch (error)
            {
                setBusy.set(false);
                refused(step, error);
                focusFirstInvalid(sheet);
                return;
            }

            try
            {
                await chain.ready();
            }
            catch
            {
                finish('warning', locale.t('profile.savedNotChain', { reason: locale.t('chain.unavailable') }));
                return;
            }

            if (chain.failed())
            {
                finish('warning', locale.t('profile.savedNotChain', { reason: locale.t('chain.unavailable') }));
                return;
            }

            if (!chain.configured())
            {
                finish('success', locale.t('profile.savedHere'));
                return;
            }

            if (!changedOnChain() && chain.sync() === 'synced')
            {
                finish('success', locale.t('profile.saved'));
                return;
            }

            setPublishing.set(true);
            const outcome = await chain.publish();

            if (outcome === 'published')
            {
                finish('success', locale.t('profile.savedChain', { chain: NURA_CHAIN.name }));
                return;
            }

            finish('warning', locale.t('profile.savedNotChain', { reason: locale.t(PUBLISH_COPY[outcome], { chain: NURA_CHAIN.name }) }));
        };

        return h('div', { class: 'flex flex-col gap-5 p-5', ref: (element: HTMLDivElement) => sheet = element },
            SheetHeader({
                get title() { return locale.t(pictureOnly() ? 'profile.pictureTitle' : 'profile.title'); },
                get lead() { return locale.t(lead()); },
                onClose: () => props.close(false)
            }),
            Show({
                get when() { return pictureOnly(); },
                children: () => Field({
                    id: 'profile-picture',
                    get label() { return locale.t('profile.picture'); },
                    get hint() { return locale.t('profile.pictureHint'); },
                    get error()
                    {
                        const pictureRefusalNow = pictureRefusal();
                        return pictureRefusalNow === '' ? undefined : pictureRefusalNow;
                    },
                    children: () => h('div', { class: 'flex items-center gap-4' },
                        Avatar({ get person() { return face(); }, size: 'xl' }),
                        h('div', { class: 'flex flex-wrap gap-2' },
                            h('input',
                                {
                                    id: 'profile-picture',
                                    type: 'file',
                                    accept: 'image/png,image/jpeg,image/webp',
                                    class: 'sr-only',
                                    tabindex: '-1',
                                    ref: (element: HTMLInputElement) => chooser = element,
                                    onChange: (event: Event) =>
                                    {
                                        const input = event.currentTarget as HTMLInputElement;
                                        void choose(input.files?.[0]);
                                        input.value = '';
                                    }
                                }
                            ),
                            Button({
                                variant: 'outline',
                                size: 'sm',
                                leading: 'edit',
                                get disabled() { return busy(); },
                                onClick: () => chooser?.click(),
                                children: () => locale.t('profile.pictureChoose')
                            }),
                            Show({
                                get when() { return picture() !== '' || preview() !== ''; },
                                children: () => Button({
                                    variant: 'ghost',
                                    size: 'sm',
                                    leading: 'trash',
                                    get disabled() { return busy(); },
                                    get onClick() { return remove; },
                                    children: () => locale.t('profile.pictureRemove')
                                })
                            })
                        )
                    )
                })
            }),
            Show({
                get when() { return !pictureOnly(); },
                children: () => h('div', { class: 'flex flex-col gap-5' },
                    Field({
                        id: 'profile-handle',
                        get label() { return locale.t('profile.handle'); },
                        get hint() { return locale.t('profile.handleHint'); },
                        get error() { return handleError(); },
                        children: () => Input({
                            id: 'profile-handle',
                            get value() { return handle(); },
                            onInput: (value) => setHandle.set(value),
                            onBlur: () => setHandleLeft.set(handleLeft() || changedHandle()),
                            get maxlength() { return HANDLE_MAX; },
                            leading: 'me',
                            get invalid() { return handleError() !== null; },
                            get describedBy() { return describedBy('profile-handle', handleError()); },
                            autocomplete: 'username',
                            get label() { return locale.t('profile.handle'); }
                        })
                    }),
                    Field({
                        id: 'profile-name',
                        get label() { return locale.t('profile.name'); },
                        get hint() { return locale.t('profile.nameHint'); },
                        get error() { return nameError(); },
                        children: () => Input({
                            id: 'profile-name',
                            get value() { return displayName(); },
                            onInput: (value) => setDisplayName.set(value),
                            onBlur: () => setNameLeft.set(nameLeft() || displayName() !== (current?.displayName ?? '')),
                            get maxlength() { return NAME_MAX; },
                            get invalid() { return nameError() !== null; },
                            get describedBy() { return describedBy('profile-name', nameError()); },
                            autocomplete: 'nickname',
                            get label() { return locale.t('profile.name'); }
                        })
                    }),
                    Field({
                        id: 'profile-bio',
                        get label() { return locale.t('profile.bio'); },
                        get hint() { return locale.plural('profile.bioLeft', BIO_MAX - bio().length); },
                        get error() { return bioError(); },
                        children: () => TextArea({
                            id: 'profile-bio',
                            get value() { return bio(); },
                            onInput: (value) => setBio.set(value),
                            get maxlength() { return BIO_MAX; },
                            get invalid() { return bioError() !== null; },
                            get describedBy() { return describedBy('profile-bio', bioError()); },
                            get label() { return locale.t('profile.bio'); }
                        })
                    })
                )
            }),
            Show({
                get when() { return publishing(); },
                children: () => h('p', { role: 'status', class: 'rounded-tile bg-accent/10 px-3 py-2 text-ui-sm text-text' },
                    () => locale.t('profile.publishing', { chain: NURA_CHAIN.name })
                )
            }),
            Show({
                get when() { return failed(); },
                children: () => h('p', { role: 'alert', class: 'text-ui-sm text-danger', 'data-failed': true },
                    () => failureWords()
                )
            }),
            h('div', { class: 'flex justify-end gap-2' },
                Button({
                    variant: 'ghost',
                    get disabled() { return busy(); },
                    onClick: () => props.close(false),
                    children: () => locale.t('common.cancel')
                }),
                Button({
                    variant: 'primary',
                    leading: 'check-circle',
                    get loading() { return busy(); },
                    onClick: () => void save(),
                    children: () => locale.t('profile.save')
                })
            )
        );
    });
}
