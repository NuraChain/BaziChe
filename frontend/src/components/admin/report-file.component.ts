import { createSignal, createMemo, onMount, h, Show, componentScope } from 'azerothjs';

import type { SentFile } from '../../../../backend/src/contract.ts';
import Icon from '../../shared/icons/icon.component.ts';
import { openSent } from '../../features/chat/lib/chat-file.ts';
import { ChatFileError, reportedFile } from '../../features/chat/services/chat-files.ts';
import type { FileFault } from '../../features/chat/stores/file-loads.store.ts';
import { useLocale } from '../../shared/i18n/locale.store.ts';
import { extensionOf, FILE_FAULTS, middleOf, thumbOf } from '../../features/chat/components/file-parts.ts';
import { sizeSaid } from '../../features/chat/components/gist.ts';
import LazyMediaPlayer from '../../features/chat/components/lazy-media-player.component.ts';
import Spinner from '../../shared/ui/spinner.component.ts';

/**
 * A reported photo, video or file, fetched from the file its report keeps and opened under the key
 * its disclosed document carries, as a reader's browser would open it. Nothing is fetched until it is
 * asked for: a photo or a video waits behind its thumb, blurred, so nobody on the staff is shown it by
 * chance, and a file says its name, size and kind. Judged by its own bytes as the chat judges it: a
 * photo or a video its bytes do not show to be one is not shown, and a kind of file nobody is handed is
 * not saved.
 */
export default function ReportFile(props: { report: string; file: SentFile })
{
    return componentScope(() =>
    {
        const locale = useLocale();

        let address: string | null = null;
        let stop: AbortController | null = null;
        const [loading, setLoading] = createSignal(false);
        const [fraction, setFraction] = createSignal(0);
        const [url, setUrl] = createSignal('');
        const [fault, setFault] = createSignal(null as FileFault | null);
        const file = createMemo(() => props.file);
        const shown = createMemo(() => file().as !== 'file');
        const photo = createMemo(() => file().as === 'photo');
        const ready = createMemo(() => url() !== '');
        const thumb = createMemo(() => thumbOf(file().thumb));
        const ratio = createMemo(() =>
        {
            const fileNow = file();
            return fileNow.w !== undefined && fileNow.h !== undefined ? `${ fileNow.w } / ${ fileNow.h }` : '4 / 3';
        });
        const size = createMemo(() => sizeSaid(file().bytes, locale));
        const refused = createMemo(() => fault() === 'refused');
        const alarming = createMemo(() => fault() === 'tampered' || refused());
        const faulted = createMemo(() => fault() !== null);
        const retry = createMemo(() => fault() === 'failed');
        const said = createMemo(() =>
        {
            const faultNow = fault();
            return faultNow === null ? '' : locale.t(FILE_FAULTS[faultNow]);
        });
        const asking = createMemo(() => loading()
            ? locale.t('chat.file.cancel')
            : (shown() ? locale.t(photo() ? 'admin.report.showPhoto' : 'admin.report.showVideo') : locale.t('chat.file.download', { name: file().name, size: size() })));
        const percent = createMemo(() => `${ Math.round(fraction() * 100) }%`);
        const letGo = () =>
        {
            stop?.abort();
            stop = null;

            if (address !== null)
            {
                URL.revokeObjectURL(address);
                address = null;
            }
        };

        /** Fetches it and opens it, or stops it while it comes; what kept it away is said under it. */
        const ask = async () =>
        {
            if (loading())
            {
                stop?.abort();
                return;
            }

            const asked = new AbortController();

            stop = asked;
            setLoading.set(true);
            setFraction.set(0);
            setFault.set(null);

            try
            {
                const body = await reportedFile()(props.report, (part) =>
                {
                    if (!asked.signal.aborted)
                    {
                        setFraction.set(part);
                    }
                }, asked.signal);
                const opened = await openSent(body, file());

                // Stopped, or the page let go of it, while it was being opened: nothing is shown or kept.
                if (asked.signal.aborted)
                {
                    return;
                }

                if (typeof opened === 'string')
                {
                    setFault.set(opened);
                    return;
                }

                address = URL.createObjectURL(new Blob([opened.plain as BlobPart], { type: opened.type }));
                setUrl.set(address);
            }
            catch (error)
            {
                if (!(error instanceof ChatFileError && error.failure === 'cancelled'))
                {
                    setFault.set(error instanceof ChatFileError && error.failure === 'file-missing' ? 'gone' : 'failed');
                }
            }
            finally
            {
                if (stop === asked)
                {
                    stop = null;
                }

                setLoading.set(false);
            }
        };
        onMount(() => {
            return letGo;
        });

        return h('div', { class: 'flex flex-col gap-2', 'data-report-file': () => file().as },
            Show({
                get when() { return shown(); },
                fallback: () => h('div',
                    {
                        class: 'flex min-w-0 items-center gap-3 rounded-tile border-s-2 border-accent bg-sunk px-3 py-2',
                        dir: () => locale.dir()
                    },
                    Show({
                        get when() { return ready(); },
                        fallback: () => Show({
                            get when() { return refused(); },
                            fallback: () => h('button',
                                {
                                    type: 'button',
                                    class: 'relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent-fill text-accent-ink transition-transform duration-150 active:scale-95 motion-reduce:transition-none',
                                    'aria-label': () => asking(),
                                    'aria-busy': () => loading() ? 'true' : undefined,
                                    'data-download': () => loading() ? 'loading' : 'idle',
                                    onClick: () => void ask()
                                },
                                Icon({
                                    get name() { return loading() ? 'close' : 'download'; },
                                    get size() { return 18; }
                                })
                            ),
                            children: () => h('span',
                                {
                                    class: 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-danger-fill text-accent-ink',
                                    'aria-hidden': 'true',
                                    'data-refused': true
                                },
                                Icon({ name: 'alert', get size() { return 18; } })
                            )
                        }),
                        children: () => h('a',
                            {
                                class: 'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent-fill text-accent-ink',
                                'data-save': true,
                                href: () => url(),
                                download: () => file().name,
                                'aria-label': () => locale.t('chat.file.save', { name: file().name })
                            },
                            Icon({ name: 'file', get size() { return 18; } })
                        )
                    }),
                    h('span', { class: 'flex min-w-0 flex-1 flex-col' },
                        h('span',
                            {
                                class: 'truncate text-ui-sm font-semibold text-text',
                                dir: 'auto',
                                'data-name': true,
                                title: () => file().name
                            },
                            () => middleOf(file().name)
                        ),
                        h('span', { class: 'flex items-center gap-1 text-ui-2xs tabular-nums text-muted' },
                            h('span', { 'data-size': true }, () => size()),
                            h('span', { 'aria-hidden': 'true' }, '·'),
                            h('span', {},
                                () =>
                                {
                                    const fileNow = file();
                                    return extensionOf(fileNow.name, fileNow.mime);
                                }
                            )
                        )
                    ),
                    Show({
                        get when() { return loading(); },
                        children: () => h('span',
                            { class: 'shrink-0 text-ui-2xs tabular-nums text-muted', dir: 'ltr', 'data-fraction': true },
                            () => percent()
                        )
                    })
                ),
                children: () => h('div',
                    {
                        class: 'relative w-full max-w-md overflow-hidden rounded-tile bg-black',
                        'data-media-box': true,
                        style: () => `aspect-ratio: ${ ratio() }; max-height: 28rem`
                    },
                    Show({
                        get when() { return ready(); },
                        fallback: () => h('div', { class: 'absolute inset-0', 'data-veil': true },
                            Show({
                                get when() { return thumb() !== null; },
                                children: () => h('img',
                                    {
                                        alt: '',
                                        class: 'absolute inset-0 h-full w-full scale-110 object-cover blur-xl',
                                        'aria-hidden': 'true',
                                        src: () => thumb() ?? ''
                                    }
                                )
                            }),
                            h('div',
                                {
                                    class: 'absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 p-4 text-center'
                                },
                                h('button',
                                    {
                                        type: 'button',
                                        class: 'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control bg-void/85 px-4 text-ui-sm font-semibold text-text ring-1 ring-line-strong transition-colors hover:bg-raised',
                                        'aria-busy': () => loading() ? 'true' : undefined,
                                        'data-show': () => loading() ? 'loading' : 'idle',
                                        onClick: () => void ask()
                                    },
                                    Show({
                                        get when() { return loading(); },
                                        fallback: () => Icon({
                                            get name() { return photo() ? 'image' : 'play'; },
                                            get size() { return 18; }
                                        }),
                                        children: () => Spinner({ get size() { return 16; } })
                                    }),
                                    h('span', {}, () => asking())
                                ),
                                h('span',
                                    { class: 'max-w-64 text-balance text-ui-2xs text-white/80', 'data-veiled': true },
                                    () => locale.t('admin.report.veiled')
                                )
                            ),
                            Show({
                                get when() { return loading(); },
                                children: () => h('span',
                                    {
                                        class: 'absolute inset-x-0 bottom-0 h-1 origin-left bg-accent',
                                        'aria-hidden': 'true',
                                        'data-fraction': true,
                                        style: () => `transform: scaleX(${ fraction() })`
                                    }
                                )
                            })
                        ),
                        children: () => Show({
                            get when() { return photo(); },
                            fallback: () => LazyMediaPlayer({
                                get url() { return url(); },
                                get label() { return locale.t('chat.video.label'); },
                                get ms() { return file().ms; }
                            }),
                            children: () => h('img',
                                {
                                    class: 'absolute inset-0 h-full w-full object-contain',
                                    'data-shown': true,
                                    src: () => url(),
                                    alt: () => locale.t('admin.report.photoAlt')
                                }
                            )
                        })
                    })
                )
            }),
            Show({
                get when() { return faulted(); },
                children: () => h('p',
                    {
                        class: () => [
                            'flex flex-wrap items-center gap-x-2 text-ui-sm',
                            alarming() ? 'text-danger' : 'text-muted'
                        ].join(' '),
                        role: () => alarming() ? 'alert' : 'status',
                        'data-fault': () => fault() ?? ''
                    },
                    h('span', {}, () => said()),
                    Show({
                        get when() { return retry(); },
                        children: () => h('button',
                            {
                                type: 'button',
                                class: 'relative cursor-pointer font-semibold text-accent underline-offset-2 hover:underline coarse:before:absolute coarse:before:-inset-x-1 coarse:before:-inset-y-3.5',
                                onClick: () => void ask()
                            },
                            () => locale.t('common.retry')
                        )
                    })
                )
            })
        );
    });
}
