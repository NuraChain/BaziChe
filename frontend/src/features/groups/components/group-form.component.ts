import { createMemo, createSignal, h, Show, For, componentScope } from 'azerothjs';

import { FIRST_MEMBERS_MOST, SWITCH_DEFAULTS, mayIn, type GroupSwitches } from '../../../../../backend/src/contract.ts';
import type { GroupPrivacy, GroupSummary } from '../../../shared/api/api.ts';
import { CRESTS, crestOf } from '../data/crests.ts';
import { GAMES, type GameId } from '../../../shared/data/games.ts';
import type { Person } from '../../../shared/data/person.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { whyFailed } from '../../../shared/lib/failure.ts';
import { describedBy, focusFirstInvalid, refusedFields } from '../../../shared/lib/form.ts';
import { shrinkPicture } from '../../../shared/lib/picture.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { namesOf, narrowed, SEARCH_FROM } from '../../../shared/lib/search.service.ts';
import { useAccount } from '../../account/stores/account.store.ts';
import { useCatalogue } from '../../games/stores/catalogue.store.ts';
import { useGroups } from '../stores/groups.store.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import type { OverlayProps } from '../../../shared/stores/overlay.store.ts';
import { usePeople } from '../../social/stores/people.store.ts';
import { usePresence } from '../../social/stores/presence.store.ts';
import { useSocial } from '../../social/stores/social.store.ts';
import { useToasts } from '../../../shared/stores/toasts.store.ts';
import Avatar from '../../../shared/ui/avatar.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Field from '../../../shared/ui/field.component.ts';
import Input from '../../../shared/ui/input.component.ts';
import SearchInput from '../../../shared/ui/search-input.component.ts';
import Segmented, { type SegmentItem } from '../../../shared/ui/segmented.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import GroupCrest from './group-crest.component.ts';
import GroupSwitchList from './group-switches.component.ts';

const NAME_MAX = 60;
const BLURB_MAX = 240;

/**
 * One form for making a group and for editing one.
 *
 * The same fields either way, because they are the same fields - and an edit submits all of them
 * rather than a patch, so there is no tri-state for "leave this alone" versus "clear it". What
 * the form does NOT offer is the slug: it is claimed once, and a url that moves when somebody
 * renames a group is a url that breaks every link they shared.
 *
 * A refusal is said in the form, which stays open with everything as it was typed: a field the
 * server named under that field, for as long as it still says what was refused, and anything else
 * once, above the buttons.
 *
 * Making a group also asks who is in it from the start, friends only for the reason the add sheet
 * gives, and, folded away, what its members may do, which starts where the server would start it.
 */
export default function GroupForm(props: OverlayProps & { group?: GroupSummary })
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const groups = useGroups();
        const catalogue = useCatalogue();
        const toasts = useToasts();
        const account = useAccount();
        const social = useSocial();
        const people = usePeople();
        const presence = usePresence();
        const editing = createMemo(() => props.group !== undefined);
        const [name, setName] = createSignal(props.group?.name ?? '');
        const [blurb, setBlurb] = createSignal(props.group?.blurb ?? '');
        const [crest, setCrest] = createSignal(crestOf(props.group?.crest ?? CRESTS[0]));
        const [game, setGame] = createSignal(props.group?.game ?? '');
        const [privacy, setPrivacy] = createSignal<GroupPrivacy>(props.group?.privacy ?? 'public');
        const [touched, setTouched] = createSignal(false);
        const [pending, setPending] = createSignal(false);
        const [nameSaid, setNameSaid] = createSignal(null as { value: string; key: MessageKey } | null);
        const [blurbSaid, setBlurbSaid] = createSignal(null as { value: string; key: MessageKey } | null);
        const [failure, setFailure] = createSignal(null as MessageKey | null);
        /** The photo kept now (an address), one chosen here and not yet sent (its data and how it looks), and why one could not be read. */
        const [picture, setPicture] = createSignal(props.group?.photo ?? '');
        const [picked, setPicked] = createSignal('');
        const [preview, setPreview] = createSignal('');
        const [pictureRefusal, setPictureRefusal] = createSignal('');
        /** Who is in a new group from the start, by handle, and what they may do there. */
        const [chosen, setChosen] = createSignal([] as string[]);
        const [query, setQuery] = createSignal('');
        const [switches, setSwitches] = createSignal<GroupSwitches>(SWITCH_DEFAULTS);
        const [approval, setApproval] = createSignal(false);
        let form: HTMLElement | null = null;
        let chooser: HTMLInputElement | null = null;

        // A hue per crest rather than a colour picker: five crests and five hues is a palette, and a
        // free hue is how a group ends up the same grey as every other group.
        const hue = createMemo(() => props.group?.hue ?? CRESTS.indexOf(crest()) * 67 + 25);
        const tooShort = createMemo(() => name().trim().length < 2);
        const nameKey = createMemo(() => { const nameSaidNow = nameSaid(); return touched() && tooShort()
            ? 'groups.nameShort'
            : nameSaidNow !== null && name() === nameSaidNow.value ? nameSaidNow.key : null; });
        const nameError = createMemo(() =>
        {
            const nameKeyNow = nameKey();
            return nameKeyNow === null ? null : locale.t(nameKeyNow);
        });
        const blurbError = createMemo(() =>
        {
            const blurbSaidNow = blurbSaid();
            return blurbSaidNow !== null && blurb() === blurbSaidNow.value ? locale.t(blurbSaidNow.key) : null;
        });
        const failed = createMemo(() => failure() !== null);
        const failureWords = createMemo(() =>
        {
            const failureNow = failure();
            return failureNow === null ? '' : locale.t(failureNow);
        });
        // The hint carries the actual rule. "Invite only" as a bare label does not tell anybody that a
        // non-member gets "No such group.", and that sentence is the whole feature.
        const privacyHint = createMemo(() => locale.t(privacy() === 'private' ? 'groups.privacy.privateHint' : 'groups.privacy.publicHint'));
        const shownPhoto = createMemo(() =>
        {
            const previewNow = preview();
            return previewNow !== '' ? previewNow : picture();
        });
        const photographed = createMemo(() => shownPhoto() !== '');
        const pictureError = createMemo(() =>
        {
            const pictureRefusalNow = pictureRefusal();
            return pictureRefusalNow === '' ? null : pictureRefusalNow;
        });
        /** The doors are the owner's to open and close: whoever else may change how the group looks keeps them as they are. */
        const opensDoors = createMemo(() => props.group === undefined
            || mayIn({ role: props.group.role ?? null, rights: props.group.rights ?? [], muted: props.group.muted !== undefined }, props.group.switches, 'permissions'));
        const friends = createMemo(() => social.friends()
            .map((handle) => people.byHandle(handle))
            .filter((person): person is Person => person !== null)
            .sort((a, b) => (presence.isOnline(a.id) ? 0 : 1) - (presence.isOnline(b.id) ? 0 : 1)));
        const matches = createMemo(() => narrowed(friends(), query(), namesOf));
        const graph = createMemo(() => social.reading('graph'));
        const graphReading = createMemo(() => graph() === 'reading');
        const graphFailed = createMemo(() => graph() === 'failed');
        const searchable = createMemo(() => graph() === 'read' && friends().length > SEARCH_FROM);
        const listed = createMemo(() => matches().length > 0);
        const friendless = createMemo(() => graph() === 'read' && friends().length === 0);
        const unmatched = createMemo(() => graph() === 'read' && friends().length > 0 && matches().length === 0);
        const full = createMemo(() => chosen().length >= FIRST_MEMBERS_MOST);
        const counted = createMemo(() => chosen().length > 0);
        const chosenWords = createMemo(() => locale.plural('groups.firstChosen', chosen().length));
        const unmatchedWords = createMemo(() => locale.t('search.empty', { query: query().trim() }));
        const fullWords = createMemo(() => locale.t('groups.firstFull', { most: locale.n(FIRST_MEMBERS_MOST) }));
        const pick = (handle: string) =>
        {
            if (chosen().includes(handle))
            {
                setChosen.set(chosen().filter((one) => one !== handle));
            }
            else if (!full())
            {
                setChosen.set([...chosen(), handle]);
            }
        };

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

        const removePhoto = () =>
        {
            setPicture.set('');
            setPicked.set('');
            setPreview.set('');
            setPictureRefusal.set('');
        };

        const submit = async () =>
        {
            setTouched.set(true);
            setFailure.set(null);

            if (pending())
            {
                return;
            }

            if (tooShort())
            {
                focusFirstInvalid(form);
                return;
            }

            setPending.set(true);
            try
            {
                // A new photo goes up first and is kept by its address, so a second try after a refusal does not send it again.
                if (picked() !== '')
                {
                    setPicture.set(await account.uploadAvatar(picked()));
                    setPicked.set('');
                    setPreview.set('');
                }

                const photo = picture() === (props.group?.photo ?? '') ? undefined : picture();
                const draft = { name: name().trim(), blurb: blurb().trim(), crest: crest(), game: game(), privacy: privacy(), ...(photo === undefined ? {} : { photo }) };
                const saved = props.group === undefined
                    ? await groups.create({ ...draft, hue: hue(), members: chosen(), switches: switches(), approval: approval() })
                    : await groups.edit(props.group.id, draft);

                toasts.show({
                    kind: 'success',
                    text: props.group === undefined
                        ? locale.t('groups.made', { name: saved.name })
                        : locale.t('groups.saved', { name: saved.name })
                });
                props.close(saved);
            }
            catch (error)
            {
                const fields = refusedFields(error);
                const named = fields.get('name');
                const described = fields.get('blurb');

                if (named === undefined && described === undefined)
                {
                    setFailure.set(whyFailed(error));
                }
                else
                {
                    setNameSaid.set(named === undefined ? null : { value: name(), key: named });
                    setBlurbSaid.set(described === undefined ? null : { value: blurb(), key: described });
                }

                focusFirstInvalid(form);
            }
            finally
            {
                setPending.set(false);
            }
        };

        return h('form',
            {
                class: 'flex flex-col gap-5 p-5',
                ref: (element: HTMLFormElement) => form = element,
                onSubmit: (event: SubmitEvent) =>
                {
                    event.preventDefault();
                    void submit();
                }
            },
            h('div', {},
                h('h2', { class: 'title text-ui-xl text-text' },
                    () => editing()
                        ? locale.t('groups.editTitle', { name: props.group!.name })
                        : locale.t('groups.createTitle')
                ),
                Show({
                    get when() { return !editing(); },
                    children: () => h('p', { class: 'mt-2 text-ui-base text-muted' },
                        () => locale.t('groups.createLead')
                    )
                })
            ),
            Field({
                id: 'group-photo',
                get label() { return locale.t('groups.photo'); },
                get hint() { return locale.t('groups.photoHint'); },
                get error() { return pictureError(); },
                children: () => h('div', { class: 'flex items-center gap-4' },
                    GroupCrest({
                        get crest() { return crest(); },
                        get hue() { return hue(); },
                        get photo() { return shownPhoto(); },
                        size: 'lg'
                    }),
                    h('div', { class: 'flex flex-wrap gap-2' },
                        h('input',
                            {
                                id: 'group-photo',
                                type: 'file',
                                accept: 'image/png,image/jpeg,image/webp',
                                class: 'sr-only',
                                tabindex: '-1',
                                ref: (element: HTMLInputElement) => chooser = element as HTMLInputElement,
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
                            get disabled() { return pending(); },
                            onClick: () => chooser?.click(),
                            children: () => locale.t('groups.photoChoose')
                        }),
                        Show({
                            get when() { return photographed(); },
                            children: () => Button({
                                variant: 'ghost',
                                size: 'sm',
                                leading: 'trash',
                                get disabled() { return pending(); },
                                get onClick() { return removePhoto; },
                                children: () => locale.t('groups.photoRemove')
                            })
                        })
                    )
                )
            }),
            Field({
                id: 'group-name',
                get label() { return locale.t('groups.name'); },
                get hint() { return locale.t('groups.nameHint'); },
                get error() { return nameError(); },
                children: () => Input({
                    id: 'group-name',
                    get value() { return name(); },
                    onInput: (value) => setName.set(value),
                    get maxlength() { return NAME_MAX; },
                    get invalid() { return nameError() !== null; },
                    get describedBy() { return describedBy('group-name', nameError()); }
                })
            }),
            Field({
                id: 'group-blurb',
                get label() { return locale.t('groups.blurb'); },
                get hint() { return locale.t('groups.blurbHint'); },
                get error() { return blurbError(); },
                children: () => Input({
                    id: 'group-blurb',
                    get value() { return blurb(); },
                    onInput: (value) => setBlurb.set(value),
                    get maxlength() { return BLURB_MAX; },
                    get invalid() { return blurbError() !== null; },
                    get describedBy() { return describedBy('group-blurb', blurbError()); }
                })
            }),
            h('fieldset', { class: 'flex flex-col gap-2' },
                h('legend', { class: 'label text-ui-sm text-muted' }, () => locale.t('groups.crest')),
                h('div', { class: 'flex flex-wrap gap-2' },
                    For({
                        get each() { return CRESTS; },
                        key: (one) => one,
                        children: (one, index) => h('button',
                            {
                                type: 'button',
                                class: () => [
                                    'flex h-12 w-12 cursor-pointer items-center justify-center rounded-tile border transition-colors coarse:h-14 coarse:w-14',
                                    crest() === one()
                                        ? 'border-accent bg-accent/10 text-accent'
                                        : 'border-line bg-field text-muted hover:border-line-strong'
                                ].join(' '),
                                'aria-pressed': () => crest() === one(),
                                'aria-label': () => locale.t('groups.crestOf', { number: locale.n(index() + 1) }),
                                onClick: () => setCrest.set(one())
                            },
                            Icon({ get name() { return one(); }, get size() { return 22; } })
                        )
                    })
                )
            ),
            Show({
                get when() { return opensDoors(); },
                children: () => h('fieldset', { class: 'flex flex-col gap-2' },
                    h('legend', { class: 'label text-ui-sm text-muted' }, () => locale.t('groups.privacy')),
                    Segmented({
                        block: true,
                        get label() { return locale.t('groups.privacy'); },
                        get value() { return privacy(); },
                        get items(): SegmentItem[]
                        {
                            return [
                                { id: 'public', label: locale.t('groups.privacy.public'), icon: 'discover' },
                                { id: 'private', label: locale.t('groups.privacy.private'), icon: 'lock' }
                            ];
                        },
                        onChange: (id) => setPrivacy.set(id as GroupPrivacy)
                    }),
                    h('p', { class: 'text-ui-xs text-faint' }, () => privacyHint())
                )
            }),
            h('fieldset', { class: 'flex flex-col gap-2' },
                h('legend', { class: 'label text-ui-sm text-muted' }, () => locale.t('groups.game')),
                h('div', { class: 'flex flex-wrap gap-2' },
                    h('button',
                        {
                            type: 'button',
                            class: () => [
                                'min-h-11 cursor-pointer rounded-control border px-3 text-ui-sm font-semibold transition-colors',
                                game() === ''
                                    ? 'border-accent bg-accent/10 text-accent'
                                    : 'border-line bg-field text-muted hover:border-line-strong'
                            ].join(' '),
                            'aria-pressed': () => game() === '',
                            onClick: () => setGame.set('')
                        },
                        () => locale.t('groups.noGame')
                    ),
                    For({
                        get each() { return GAMES; },
                        key: (one) => one.id,
                        children: (one) => h('button',
                            {
                                type: 'button',
                                class: () => [
                                    'min-h-11 cursor-pointer rounded-control border px-3 text-ui-sm font-semibold transition-colors',
                                    game() === one().id
                                        ? 'border-accent bg-accent/10 text-accent'
                                        : 'border-line bg-field text-muted hover:border-line-strong'
                                ].join(' '),
                                'aria-pressed': () => game() === one().id,
                                onClick: () => setGame.set(one().id)
                            },
                            () => locale.t(catalogue.byId(one().id as GameId).nameKey)
                        )
                    })
                )
            ),
            Show({
                get when() { return !editing(); },
                children: () => h('div', { class: 'contents', 'data-setup': true },
                    h('fieldset', { class: 'flex flex-col gap-2', 'data-first': true },
                        h('legend',
                            { class: 'label mb-1 flex w-full items-center justify-between gap-3 text-ui-sm text-muted' },
                            h('span', {}, () => locale.t('groups.firstMembers')),
                            Show({
                                get when() { return counted(); },
                                children: () => h('span', { class: 'text-ui-xs font-semibold text-accent', 'data-chosen': true },
                                    () => chosenWords()
                                )
                            })
                        ),
                        h('p', { class: 'text-ui-xs text-faint' },
                            () => locale.t('groups.firstMembersLead', { most: locale.n(FIRST_MEMBERS_MOST) })
                        ),
                        Show({
                            get when() { return searchable(); },
                            children: () => SearchInput({
                                get value() { return query(); },
                                onInput: (value) => setQuery.set(value),
                                get placeholder() { return locale.t('create.search'); },
                                get label() { return locale.t('create.search'); }
                            })
                        }),
                        Show({
                            get when() { return graphReading(); },
                            children: () => h('div', { class: 'flex flex-col', 'data-reading': true },
                                h('span', { class: 'sr-only' }, () => locale.t('common.loading')),
                                Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' }),
                                Skeleton({ avatar: true, get lines() { return 2; }, class: 'py-2' })
                            )
                        }),
                        Show({
                            get when() { return graphFailed(); },
                            children: () => ErrorState({
                                compact: true,
                                get error() { return social.failure('graph'); },
                                onRetry: () => void social.refresh()
                            })
                        }),
                        Show({
                            get when() { return friendless(); },
                            children: () => h('p', { class: 'text-ui-sm text-faint', 'data-none': true },
                                () => locale.t('groups.firstNone')
                            )
                        }),
                        Show({
                            get when() { return unmatched(); },
                            children: () => h('p', { class: 'text-ui-sm text-faint', 'data-unmatched': true },
                                () => unmatchedWords()
                            )
                        }),
                        h('ul',
                            {
                                class: 'flex max-h-72 flex-col gap-0.5 overflow-y-auto rounded-panel border border-line bg-field p-1.5',
                                hidden: () => !listed(),
                                'aria-label': () => locale.t('groups.firstMembers')
                            },
                            For({
                                get each() { return matches(); },
                                key: (person) => person.id,
                                children: (person) => h('li', {},
                                    h('button',
                                        {
                                            type: 'button',
                                            class: () => `flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-tile px-2 py-1.5 text-start transition-colors hover:bg-raised/70 disabled:cursor-not-allowed disabled:opacity-50 ${ chosen().includes(person().id) ? 'bg-accent/10' : '' }`,
                                            'aria-pressed': () => chosen().includes(person().id),
                                            disabled: () => full() && !chosen().includes(person().id),
                                            onClick: () => pick(person().id)
                                        },
                                        Avatar({
                                            get person() { return person(); },
                                            size: 'sm',
                                            get presence() { return presence.dot(person().id); }
                                        }),
                                        h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                                            h('span',
                                                { class: 'truncate text-ui-base font-semibold text-text', dir: 'auto' },
                                                () => person().displayName
                                            ),
                                            h('span', { class: 'truncate text-ui-xs text-muted', dir: 'ltr' },
                                                '@',
                                                () => person().handle
                                            )
                                        ),
                                        h('span',
                                            {
                                                'aria-hidden': 'true',
                                                class: () => `flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${ chosen().includes(person().id) ? 'border-accent-fill bg-accent-fill text-accent-ink' : 'border-line text-transparent' }`
                                            },
                                            Icon({ name: 'selected', get size() { return 14; } })
                                        )
                                    )
                                )
                            })
                        ),
                        Show({
                            get when() { return full(); },
                            children: () => h('p', { role: 'status', class: 'text-ui-xs text-faint', 'data-full': true },
                                () => fullWords()
                            )
                        })
                    ),
                    h('details', { class: 'group/perm', 'data-permissions': true },
                        h('summary',
                            {
                                class: 'flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-tile border border-line bg-field px-3 py-2 [&::-webkit-details-marker]:hidden'
                            },
                            h('span', { class: 'flex min-w-0 flex-col' },
                                h('span', { class: 'text-ui-sm font-semibold text-text' },
                                    () => locale.t('groups.tab.permissions')
                                ),
                                h('span', { class: 'text-ui-xs text-faint' }, () => locale.t('groups.permSummary'))
                            ),
                            Icon({
                                name: 'chevron-down',
                                get size() { return 16; },
                                class: 'shrink-0 text-muted transition-transform duration-150 group-open/perm:rotate-180'
                            })
                        ),
                        h('div', { class: 'mt-3' },
                            GroupSwitchList({
                                get switches() { return switches(); },
                                get approval() { return approval(); },
                                onSwitch: (name, on) => setSwitches.set({ ...switches(), [name]: on }),
                                onApproval: (on) => setApproval.set(on)
                            })
                        )
                    )
                )
            }),
            Show({
                get when() { return failed(); },
                children: () => h('p', { role: 'alert', class: 'text-ui-sm text-danger', 'data-failed': true },
                    () => failureWords()
                )
            }),
            h('div', { class: 'flex flex-col gap-2 sm:flex-row-reverse' },
                Button({
                    variant: 'primary',
                    block: true,
                    submit: true,
                    get loading() { return pending(); },
                    children: () => editing() ? locale.t('groups.save') : locale.t('groups.createSubmit')
                }),
                Button({
                    variant: 'ghost',
                    block: true,
                    onClick: () => props.close(),
                    children: () => locale.t('common.cancel')
                })
            )
        );
    });
}
