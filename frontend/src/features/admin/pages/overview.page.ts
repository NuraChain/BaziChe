import { createResource, Link, untrack, useHead, onMount, createMemo, createEffect, h, Show, For, componentScope } from 'azerothjs';

import { may } from '../../../../../backend/src/contract.ts';
import { ALERT_ABILITY, MOVES, QUEUES, OPS_REFUSALS as REFUSALS, WORKERS, type AlertKind, type Queue, type Worker } from '../../../../../backend/src/contract.ts';
import type { AdminOverview } from '../../../../../backend/src/contract.ts';
import AdminHead from '../components/admin-head.component.ts';
import When from '../../../shared/ui/when.component.ts';
import GameIcon from '../../games/components/game-icon.component.ts';
import Badge from '../../../shared/ui/badge.component.ts';
import Button from '../../../shared/ui/button.component.ts';
import ErrorState from '../../../shared/ui/error-state.component.ts';
import Panel from '../../../shared/ui/panel.component.ts';
import Skeleton from '../../../shared/ui/skeleton.component.ts';
import { ROW_LINK } from '../../../shared/ui/variants.ts';
import { client } from '../../../shared/api/api.ts';
import { GAMES } from '../../../shared/data/games.ts';
import Icon from '../../../shared/icons/icon.component.ts';
import { nuraOf } from '../../wallet/lib/nura.ts';
import { whileSeen } from '../../../shared/lib/while-seen.ts';
import type { MessageKey } from '../../../locales/en.ts';
import { useLocale } from '../../../shared/i18n/locale.store.ts';
import { useReports } from '../stores/reports.store.ts';
import { useSession } from '../../account/stores/session.store.ts';

const MB = 1_000_000;

const DAY_S = 86_400;

const HOUR_S = 3_600;

const MINUTE_S = 60;

const LISTED = 'inline-flex items-center text-ui-sm font-semibold text-accent hover:underline coarse:min-h-11';

const TILE = 'flex h-full flex-col gap-1.5 p-4';

const CHIP = 'rounded-control bg-raised px-1.5 py-0.5';

const STATUS: Record<'available' | 'disabled' | 'coming-soon', { word: MessageKey; tone: 'live' | 'gold' | 'neutral' }> = {
    available: { word: 'admin.play.status.available', tone: 'live' },
    disabled: { word: 'admin.play.status.disabled', tone: 'gold' },
    'coming-soon': { word: 'admin.play.status.coming-soon', tone: 'neutral' }
};

/** Every alert but the two "Needs you" already has a row of its own for: the payments stuck and the disagreements. */
const DRAWN = ['sockets-full', 'sockets-behind', 'watch-slow', 'errors', 'backlog', 'markets-late', 'locks-failed', 'workers-failing', 'chain-down'] as const satisfies readonly AlertKind[];

type Drawn = (typeof DRAWN)[number];

type Standing = AdminOverview['alerts'][number];

const isDrawn = (value: string): value is Drawn => DRAWN.some((one) => one === value);

const isQueue = (value: string | undefined): value is Queue => QUEUES.some((one) => one === value);

const isWorker = (value: string | undefined): value is Worker => WORKERS.some((one) => one === value);

export default function OverviewPage()
{
    return componentScope(() =>
    {
        const locale = useLocale();
        const session = useSession();
        const desk = useReports();

        useHead({ title: () => locale.t('admin.section.overview') });

        const view = createResource(() => client.admin.overview(), { name: 'admin.overview' });
        onMount(() => {
            return whileSeen(() => void view.refetch());
        });
        const held = createMemo(() => view.data() ?? null);
        createEffect(() => {
            const answered = held();

            if (answered !== null)
            {
                untrack(() => desk.told(answered.reports));
            }
        });
        const trouble = createMemo(() => view.error());
        const waiting = createMemo(() => held() === null && trouble() === null);
        const failed = createMemo(() => held() === null && trouble() !== null);
        const shown = createMemo(() => held() !== null);
        const role = createMemo(() => session.account()?.staff ?? null);
        const playable = createMemo(() => may(role(), 'play'));
        const readAt = createMemo(() =>
        {
            const heldNow = held();
            return heldNow === null
                ? ''
                : locale.t(
                    'admin.overview.readAt',
                    { time: locale.date(Date.parse(heldNow.at), { timeStyle: 'medium' }) }
                );
        });
        const counted = (count: number, key: MessageKey) => ({ count: locale.n(count), label: locale.plural(key, count) });
        const accounts = createMemo(() => locale.n(held()?.people.total ?? 0));
        const joined = createMemo(() => counted(held()?.people.day ?? 0, 'admin.overview.day'));
        const week = createMemo(() => counted(held()?.people.week ?? 0, 'admin.overview.week'));
        const seen = createMemo(() => counted(held()?.people.active ?? 0, 'admin.overview.active'));
        const suspended = createMemo(() => counted(held()?.people.suspended ?? 0, 'admin.overview.suspended'));
        const minors = createMemo(() => counted(held()?.people.minors ?? 0, 'admin.overview.minors'));
        const online = createMemo(() => locale.n(held()?.online ?? 0));
        const reportCount = createMemo(() => held()?.reports ?? 0);
        const reports = createMemo(() => locale.n(reportCount()));
        const reportsWaiting = createMemo(() => counted(reportCount(), 'admin.overview.reportsWaiting'));
        const reported = createMemo(() => reportCount() > 0);
        const playing = createMemo(() => locale.n((held()?.games ?? []).reduce((sum, one) => sum + one.matches, 0)));
        const tablesWaiting = createMemo(() => counted((held()?.games ?? []).reduce((sum, one) => sum + one.tables, 0), 'admin.play.tables'));
        const tileSaid = (title: MessageKey, value: string, sub: { count: string; label: string }) =>
            locale.t('admin.overview.tile.said', { title: locale.t(title), value, sub: `${ sub.count } ${ sub.label }` });
        const accountsTile = createMemo(() => tileSaid('admin.overview.people', accounts(), joined()));
        const onlineTile = createMemo(() => tileSaid('admin.section.live', online(), seen()));
        const reportsTile = createMemo(() =>
        {
            const reportsWaitingNow = reportsWaiting();
            return `${ reportsWaitingNow.count } ${ reportsWaitingNow.label }`;
        });
        const gamesTile = createMemo(() => tileSaid('admin.overview.tile.games', playing(), tablesWaiting()));
        const games = createMemo(() => (held()?.games ?? []).map((one) =>
        {
            const known = GAMES.find((game) => game.id === one.game) ?? null;

            return {
                game: one.game,
                known,
                name: known === null ? one.game : locale.t(known.nameKey),
                status: locale.t(STATUS[one.status].word),
                tone: STATUS[one.status].tone,
                matches: counted(one.matches, 'admin.play.matches'),
                tables: counted(one.tables, 'admin.play.tables')
            };
        }));
        const stuckCount = createMemo(() => held()?.stuck ?? 0);
        const stuck = createMemo(() => counted(stuckCount(), 'admin.overview.stuck'));
        const jammed = createMemo(() => stuckCount() > 0 && playable());
        const money = createMemo(() => held()?.money ?? null);
        const funded = createMemo(() => money() !== null);
        const paidPlaying = createMemo(() => counted(money()?.playing ?? 0, 'admin.overview.paidPlaying'));
        const inPlay = createMemo(() => locale.n(nuraOf(money()?.inPlay ?? '0'), { maximumFractionDigits: 4 }));
        const paidStuckCount = createMemo(() => money()?.stuck ?? 0);
        const paidStuck = createMemo(() => counted(paidStuckCount(), 'admin.overview.paidStuck'));
        const owed = createMemo(() => paidStuckCount() > 0);
        const shop = createMemo(() => held()?.shop ?? null);
        const selling = createMemo(() => shop() !== null);
        const moneyShown = createMemo(() => funded() || selling());
        const soldToday = createMemo(() => locale.n(nuraOf(shop()?.day ?? '0'), { maximumFractionDigits: 4 }));
        const soldWeek = createMemo(() => locale.n(nuraOf(shop()?.week ?? '0'), { maximumFractionDigits: 4 }));
        const soldAll = createMemo(() => locale.n(nuraOf(shop()?.all ?? '0'), { maximumFractionDigits: 4 }));
        const undelivered = createMemo(() => counted(shop()?.undelivered ?? 0, 'admin.shopMoney.undelivered'));
        const unpaidFor = createMemo(() => (shop()?.undelivered ?? 0) > 0);
        const checkCount = createMemo(() => held()?.checks ?? 0);
        const checks = createMemo(() => counted(checkCount(), 'admin.overview.checks'));
        const disagreeing = createMemo(() => checkCount() > 0);
        const health = createMemo(() => held()?.health ?? null);
        const watched = createMemo(() => health() !== null);
        const megabytes = (bytes: number) => locale.n(bytes / MB, { style: 'unit', unit: 'megabyte', unitDisplay: 'short', maximumFractionDigits: 0 });

        const millis = (ms: number) => locale.n(ms, { style: 'unit', unit: 'millisecond', unitDisplay: 'short', maximumFractionDigits: 1 });

        const percent = (share: number) => locale.n(share, { style: 'percent', maximumFractionDigits: 1 });

        const unit = (count: number, name: string) => locale.n(count, { style: 'unit', unit: name, unitDisplay: 'long' });

        const span = (seconds: number) =>
        {
            const days = Math.floor(seconds / DAY_S);
            const hours = Math.floor((seconds % DAY_S) / HOUR_S);
            const minutes = Math.floor((seconds % HOUR_S) / MINUTE_S);

            if (days > 0)
            {
                return locale.list([unit(days, 'day'), unit(hours, 'hour')], { type: 'unit', style: 'long' });
            }

            return hours > 0 ? locale.list([unit(hours, 'hour'), unit(minutes, 'minute')], { type: 'unit', style: 'long' }) : unit(minutes, 'minute');
        };

        const waited = (seconds: number) => (seconds < MINUTE_S ? unit(seconds, 'second') : span(seconds));

        /** An api feature is named by its address, left to right in every language; the pages and the rest of the api by words. */
        const familyOf = (family: string) =>
            (family === 'pages' || family === 'other'
                ? { text: locale.t(family === 'pages' ? 'admin.family.pages' : 'admin.family.other'), dir: 'auto', code: false }
                : { text: `/api/${ family }`, dir: 'ltr', code: true });

        const queueOf = (about: string | undefined) => (isQueue(about) ? locale.t(`admin.queue.${ about }`) : about ?? '');

        const workerOf = (about: string | undefined) => (isWorker(about) ? locale.t(`admin.worker.${ about }`) : about ?? '');

        const sentenceOf = (one: Standing, kind: Drawn) =>
        {
            const count = locale.n(one.value);

            switch (kind)
            {
                case 'sockets-full': return locale.t('admin.alert.sockets-full', { count });
                case 'sockets-behind': return locale.t('admin.alert.sockets-behind', { count });
                case 'watch-slow': return locale.t('admin.alert.watch-slow', { time: millis(one.value) });
                case 'errors': return locale.t('admin.alert.errors', { count });
                case 'backlog': return locale.t('admin.alert.backlog', { queue: queueOf(one.about), time: waited(one.value) });
                case 'markets-late': return locale.t('admin.alert.markets-late', { time: waited(one.value) });
                case 'locks-failed': return locale.t('admin.alert.locks-failed', { count });
                case 'workers-failing': return locale.t('admin.alert.workers-failing', { worker: workerOf(one.about), time: waited(one.value) });
                case 'chain-down': return locale.t('admin.alert.chain-down', { count });
            }
        };
        const standing = createMemo(() => held()?.alerts ?? []);
        const alerts = createMemo(() => standing().flatMap((one) =>
        {
            const kind = one.alert;

            if (!isDrawn(kind))
            {
                return [];
            }

            const family = kind === 'errors' && one.about !== undefined ? familyOf(one.about) : null;

            return [{
                key: `${ one.alert }:${ one.about ?? '' }`,
                tone: one.level === 'error' ? 'bg-danger/15 text-danger' : 'bg-gold/15 text-gold',
                said: sentenceOf(one, kind),
                about: family?.text ?? '',
                since: one.since,
                panel: ALERT_ABILITY[kind] === 'health' ? 'overview-server' : 'overview-payouts'
            }];
        }));
        const alerting = createMemo(() => alerts().length > 0);
        const needed = createMemo(() => reported() || jammed() || owed() || unpaidFor() || disagreeing() || alerting());
        const standingIn = (list: readonly Standing[], kind: AlertKind) => list.some((one) => one.alert === kind);

        const toPanel = (id: string) =>
        {
            const heading = document.getElementById(id);

            heading?.scrollIntoView({ block: 'start' });
            heading?.focus({ preventScroll: true });
        };
        const uptime = createMemo(() => { const healthNow = health(); return healthNow === null
            ? ''
            : locale.t(healthNow.uptime < MINUTE_S ? 'admin.overview.uptimeFresh' : 'admin.overview.uptime', { time: span(healthNow.uptime) }); });
        const memory = createMemo(() =>
        {
            const healthNow = health();
            return healthNow === null
                ? ''
                : locale.t(
                    'admin.overview.memoryValue',
                    { rss: megabytes(healthNow.rss), heap: megabytes(healthNow.heap) }
                );
        });
        const loop = createMemo(() =>
        {
            const healthNow = health();
            return healthNow === null
                ? ''
                : locale.t(
                    'admin.overview.loopValue',
                    { busy: percent(healthNow.loop.busy), stall: millis(healthNow.loop.stall) }
                );
        });
        const loopShare = createMemo(() => `${ Math.min(100, Math.round((health()?.loop.busy ?? 0) * 100)) }%`);
        const pool = createMemo(() => { const healthNow = health(); return healthNow === null
            ? ''
            : locale.t('admin.overview.poolValue', {
                open: locale.n(healthNow.pool.total),
                idle: locale.n(healthNow.pool.idle),
                waiting: locale.n(healthNow.pool.waiting)
            }); });
        const poolShare = createMemo(() =>
        {
            const healthNow = health();
            return healthNow === null || healthNow.pool.total === 0
                ? '0%'
                : `${ Math.round(((healthNow.pool.total - healthNow.pool.idle) / healthNow.pool.total) * 100) }%`;
        });
        const sockets = createMemo(() => locale.n(health()?.sockets ?? 0));
        const hour = createMemo(() =>
        {
            const healthNow = health();
            return healthNow === null
                ? ''
                : locale.t(
                    'admin.overview.hourValue',
                    { requests: locale.n(healthNow.requests), failed: locale.n(healthNow.failed) }
                );
        });
        const failing = createMemo(() => (health()?.failed ?? 0) > 0);
        const failures = createMemo(() => (health()?.failures ?? []).map((one, at) => ({ key: `${ one.at } ${ at }`, at: one.at, said: `${ one.method } ${ one.path }`, status: locale.n(one.status, { useGrouping: false }) })));
        const listed = createMemo(() => failures().length > 0);
        const watch = createMemo(() => health()?.watch ?? null);
        const measured = createMemo(() => watch() !== null);
        const total = (counts: Record<string, number>) => Object.values(counts).reduce((sum, one) => sum + one, 0);
        const socketsHour = createMemo(() => { const watchNow = watch(); return watchNow === null
            ? ''
            : locale.t('admin.overview.socketsHourValue', { opened: locale.n(watchNow.opened), closed: locale.n(total(watchNow.closed)), refused: locale.n(total(watchNow.refused)) }); });
        const closes = createMemo(() => Object.entries(watch()?.closed ?? {}).map(([code, count]) => ({ key: code, said: `${ code } × ${ locale.n(count) }` })));
        const refusals = createMemo(() => REFUSALS.filter((why) => (watch()?.refused[why] ?? 0) > 0)
            .map((why) => ({ key: why, said: locale.t('admin.overview.countedValue', { what: locale.t(`admin.refusal.${ why }`), count: locale.n(watch()?.refused[why] ?? 0) }) })));
        const outbox = createMemo(() =>
        {
            const watchNow = watch();
            return watchNow === null
                ? ''
                : locale.t(
                    'admin.overview.outboxValue',
                    { deepest: locale.n(watchNow.deepest), waiting: locale.n(watchNow.waiting) }
                );
        });
        const delivery = createMemo(() => watch()?.delivery ?? null);
        const delivered = createMemo(() => delivery() !== null);
        const deliveryValue = createMemo(() =>
        {
            const deliveryNow = delivery();
            return deliveryNow === null
                ? ''
                : locale.t(
                    'admin.overview.deliveryValue',
                    { p50: millis(deliveryNow.p50), p95: millis(deliveryNow.p95), p99: millis(deliveryNow.p99) }
                );
        });
        const deliveryFrames = createMemo(() =>
        {
            const deliveryNow = delivery();
            return deliveryNow === null
                ? ''
                : locale.t('admin.overview.deliveryFrames', { frames: locale.n(deliveryNow.frames) });
        });
        const slow = createMemo(() => standingIn(standing(), 'watch-slow'));
        const families = createMemo(() => (watch()?.families ?? []).map((one) => ({
            key: one.family,
            name: familyOf(one.family),
            said: locale.t('admin.overview.familyValue', { requests: locale.n(one.requests), failed: locale.n(one.failed) }),
            tone: one.failed > 0 ? 'text-danger' : 'text-muted'
        })));
        const asked = createMemo(() => families().length > 0);
        const behind = createMemo(() => new Set(standing().flatMap((one) => (one.alert === 'markets-late' ? ['markets'] : one.alert === 'backlog' && one.about !== undefined ? [one.about] : []))));
        const queues = createMemo(() => (watch()?.queues ?? []).filter((one) => one.count > 0).map((one) => ({
            key: one.queue,
            name: locale.t(`admin.queue.${ one.queue }`),
            said: one.oldest === undefined
                ? locale.t('admin.overview.queueValue', { count: locale.n(one.count) })
                : locale.t('admin.overview.queueOldest', { count: locale.n(one.count), time: waited(one.oldest) }),
            tone: behind().has(one.queue) ? 'text-danger' : 'text-muted'
        })));
        const queued = createMemo(() => queues().length > 0);
        const sampledAt = createMemo(() => watch()?.sampledAt ?? '');
        const sampled = createMemo(() => sampledAt() !== '');
        const marketsRun = createMemo(() => (watch()?.queues ?? []).some((one) => one.queue === 'markets'));
        const moves = createMemo(() => MOVES.filter((move) => (watch()?.moves[move] ?? 0) > 0)
            .map((move) => ({ key: move, said: locale.t('admin.overview.countedValue', { what: locale.t(`admin.move.${ move }`), count: locale.n(watch()?.moves[move] ?? 0) }) })));
        const moved = createMemo(() => moves().length > 0);
        const payouts = createMemo(() => held()?.payouts ?? null);
        const paying = createMemo(() => payouts() !== null);
        const payoutsSpan = createMemo(() => moneyShown() ? 'lg:col-span-2' : 'lg:col-span-3');
        const serverSpan = createMemo(() => moneyShown() && !paying() ? 'lg:col-span-2' : 'lg:col-span-3');
        const payStuckShown = createMemo(() => payouts()?.stuck !== undefined);
        const payStuck = createMemo(() => locale.n(payouts()?.stuck ?? 0));
        const payStuckTone = createMemo(() => (payouts()?.stuck ?? 0) > 0 ? 'text-danger' : 'text-text');
        const marketsDue = createMemo(() => payouts()?.markets ?? null);
        const marketsShown = createMemo(() => marketsDue() !== null);
        const marketsCount = createMemo(() => locale.n(marketsDue()?.count ?? 0));
        const marketsOldest = createMemo(() =>
        {
            const marketsDueNow = marketsDue();
            return marketsDueNow?.oldest === undefined
                ? ''
                : locale.t('admin.overview.payouts.oldest', { time: waited(marketsDueNow.oldest) });
        });
        const marketsTone = createMemo(() => standingIn(standing(), 'markets-late') ? 'text-danger' : 'text-text');
        const locks = createMemo(() => locale.n(payouts()?.failedLocks ?? 0));
        const locksTone = createMemo(() => standingIn(standing(), 'locks-failed') ? 'text-danger' : 'text-text');
        const reachable = createMemo(() => payouts()?.reachable ?? true);
        const chainSaid = createMemo(() => locale.t(reachable() ? 'admin.overview.payouts.reached' : 'admin.overview.payouts.unreached'));
        const chainTone = createMemo(() => reachable() ? 'text-text' : 'text-danger');
        const checksOpen = createMemo(() => payouts()?.checks ?? null);
        const checksShown = createMemo(() => checksOpen() !== null);
        const checksCount = createMemo(() => locale.n(checksOpen()?.open ?? 0));
        const checksOldest = createMemo(() =>
        {
            const checksOpenNow = checksOpen();
            return checksOpenNow?.oldest === undefined
                ? ''
                : locale.t('admin.overview.payouts.oldest', { time: waited(checksOpenNow.oldest) });
        });
        const checksTone = createMemo(() => (checksOpen()?.open ?? 0) > 0 ? 'text-danger' : 'text-text');
        const workers = createMemo(() => (payouts()?.failing ?? []).map((one) => ({
            key: one.worker,
            name: locale.t(`admin.worker.${ one.worker }`),
            said: locale.t('admin.overview.payouts.failingValue', { count: locale.n(one.count), time: waited(one.oldest) })
        })));
        const stalled = createMemo(() => workers().length > 0);

        return h('div', { class: 'flex flex-col gap-6' },
            AdminHead({
                get title() { return locale.t('admin.section.overview'); },
                get lead() { return locale.t('admin.overview.lead'); },
                get how() { return locale.t('admin.overview.how'); },
                get actions()
                {
                    return Button({
                        variant: 'outline',
                        size: 'sm',
                        leading: 'refresh',
                        onClick: () => void view.refetch(),
                        children: () => locale.t('admin.overview.read')
                    });
                }
            }),
            Show({ get when() { return waiting(); }, children: () => Skeleton({ get lines() { return 6; } }) }),
            Show({
                get when() { return failed(); },
                children: () => ErrorState({
                    get error() { return trouble(); },
                    get title() { return locale.t('admin.overview.failed'); },
                    onRetry: () => void view.refetch()
                })
            }),
            Show({
                get when() { return shown(); },
                children: () => h('div', { class: 'flex flex-col gap-6' },
                    h('section',
                        { class: 'flex flex-col gap-2', 'aria-labelledby': 'overview-needs', 'data-needs': true },
                        h('div', { class: 'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1' },
                            h('h2', { id: 'overview-needs', class: 'text-ui-sm font-semibold text-muted' },
                                () => locale.t('admin.overview.needs')
                            ),
                            h('span', { class: 'text-ui-xs text-faint', 'data-read-at': true }, () => readAt())
                        ),
                        Show({
                            get when() { return needed(); },
                            fallback: () => h('p',
                                {
                                    class: 'flex items-center gap-3 rounded-panel border border-line bg-field px-4 py-3 text-ui-base text-muted',
                                    'data-calm': true
                                },
                                h('span',
                                    {
                                        class: 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-live/15 text-live',
                                        'aria-hidden': 'true'
                                    },
                                    Icon({ name: 'check-circle', get size() { return 18; } })
                                ),
                                h('span', {}, () => locale.t('admin.overview.calm'))
                            ),
                            children: () => h('ul',
                                {
                                    class: 'flex flex-col divide-y divide-line overflow-hidden rounded-panel border border-line bg-field'
                                },
                                Show({
                                    get when() { return reported(); },
                                    children: () => h('li', {},
                                        Link({
                                            to: '/admin/reports',
                                            class: 'flex min-h-14 items-center gap-3 px-4 py-2 transition-colors duration-150 hover:bg-raised',
                                            'data-reports': true,
                                            children: () => [
                                                h('span',
                                                    {
                                                        class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold',
                                                        'aria-hidden': 'true'
                                                    },
                                                    Icon({ name: 'flag', get size() { return 18; } })
                                                ),
                                                h('span',
                                                    { class: 'min-w-0 flex-1 text-ui-base font-semibold text-text' },
                                                    h('span', { class: 'tally' }, () => reportsWaiting().count),
                                                    ' ',
                                                    () => reportsWaiting().label
                                                ),
                                                Icon({
                                                    name: 'chevron-right',
                                                    get size() { return 16; },
                                                    class: 'icon-flip shrink-0 text-faint'
                                                })
                                            ]
                                        })
                                    )
                                }),
                                Show({
                                    get when() { return jammed(); },
                                    children: () => h('li', {},
                                        Link({
                                            to: '/admin/play?view=stuck',
                                            class: 'flex min-h-14 items-center gap-3 px-4 py-2 transition-colors duration-150 hover:bg-raised',
                                            'data-stuck': true,
                                            children: () => [
                                                h('span',
                                                    {
                                                        class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger/15 text-danger',
                                                        'aria-hidden': 'true'
                                                    },
                                                    Icon({ name: 'alert', get size() { return 18; } })
                                                ),
                                                h('span',
                                                    { class: 'min-w-0 flex-1 text-ui-base font-semibold text-text' },
                                                    h('span', { class: 'tally' }, () => stuck().count),
                                                    ' ',
                                                    () => stuck().label
                                                ),
                                                Icon({
                                                    name: 'chevron-right',
                                                    get size() { return 16; },
                                                    class: 'icon-flip shrink-0 text-faint'
                                                })
                                            ]
                                        })
                                    )
                                }),
                                Show({
                                    get when() { return owed(); },
                                    children: () => h('li', {},
                                        Link({
                                            to: '/admin/money',
                                            class: 'flex min-h-14 items-center gap-3 px-4 py-2 transition-colors duration-150 hover:bg-raised',
                                            'data-owed': true,
                                            children: () => [
                                                h('span',
                                                    {
                                                        class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger/15 text-danger',
                                                        'aria-hidden': 'true'
                                                    },
                                                    Icon({ name: 'coins', get size() { return 18; } })
                                                ),
                                                h('span',
                                                    { class: 'min-w-0 flex-1 text-ui-base font-semibold text-text' },
                                                    h('span', { class: 'tally' }, () => paidStuck().count),
                                                    ' ',
                                                    () => paidStuck().label
                                                ),
                                                Icon({
                                                    name: 'chevron-right',
                                                    get size() { return 16; },
                                                    class: 'icon-flip shrink-0 text-faint'
                                                })
                                            ]
                                        })
                                    )
                                }),
                                Show({
                                    get when() { return unpaidFor(); },
                                    children: () => h('li', {},
                                        Link({
                                            to: '/admin/shop?view=orders&state=undelivered',
                                            class: 'flex min-h-14 items-center gap-3 px-4 py-2 transition-colors duration-150 hover:bg-raised',
                                            'data-undelivered': true,
                                            children: () => [
                                                h('span',
                                                    {
                                                        class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger/15 text-danger',
                                                        'aria-hidden': 'true'
                                                    },
                                                    Icon({ name: 'bag', get size() { return 18; } })
                                                ),
                                                h('span',
                                                    { class: 'min-w-0 flex-1 text-ui-base font-semibold text-text' },
                                                    h('span', { class: 'tally' }, () => undelivered().count),
                                                    ' ',
                                                    () => undelivered().label
                                                ),
                                                Icon({
                                                    name: 'chevron-right',
                                                    get size() { return 16; },
                                                    class: 'icon-flip shrink-0 text-faint'
                                                })
                                            ]
                                        })
                                    )
                                }),
                                Show({
                                    get when() { return disagreeing(); },
                                    children: () => h('li', {},
                                        Link({
                                            to: '/admin/money/checks',
                                            class: 'flex min-h-14 items-center gap-3 px-4 py-2 transition-colors duration-150 hover:bg-raised',
                                            'data-checks': true,
                                            children: () => [
                                                h('span',
                                                    {
                                                        class: 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger/15 text-danger',
                                                        'aria-hidden': 'true'
                                                    },
                                                    Icon({ name: 'wallet', get size() { return 18; } })
                                                ),
                                                h('span',
                                                    { class: 'min-w-0 flex-1 text-ui-base font-semibold text-text' },
                                                    h('span', { class: 'tally' }, () => checks().count),
                                                    ' ',
                                                    () => checks().label
                                                ),
                                                Icon({
                                                    name: 'chevron-right',
                                                    get size() { return 16; },
                                                    class: 'icon-flip shrink-0 text-faint'
                                                })
                                            ]
                                        })
                                    )
                                }),
                                For({
                                    get each() { return alerts(); },
                                    key: (one) => one.key,
                                    children: (alert) => h('li', {},
                                        h('button',
                                            {
                                                type: 'button',
                                                class: 'flex min-h-14 w-full items-center gap-3 px-4 py-2 text-start transition-colors duration-150 hover:bg-raised',
                                                'data-alert': () => alert().key,
                                                onClick: () => toPanel(alert().panel)
                                            },
                                            h('span',
                                                {
                                                    'aria-hidden': 'true',
                                                    class: () => `flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${ alert().tone }`
                                                },
                                                Icon({ name: 'alert', get size() { return 18; } })
                                            ),
                                            h('span', { class: 'flex min-w-0 flex-1 flex-col gap-0.5' },
                                                h('span',
                                                    {
                                                        class: 'text-ui-base font-semibold text-text',
                                                        'data-alert-said': true
                                                    },
                                                    () => alert().said
                                                ),
                                                h('span',
                                                    {
                                                        class: 'flex flex-wrap items-center gap-x-2 gap-y-0.5 text-ui-xs text-faint'
                                                    },
                                                    h('code',
                                                        {
                                                            class: 'font-mono text-muted empty:hidden',
                                                            dir: 'ltr',
                                                            'data-alert-about': true
                                                        },
                                                        () => alert().about
                                                    ),
                                                    When({ get at() { return alert().since; } })
                                                )
                                            ),
                                            Icon({
                                                name: 'chevron-right',
                                                get size() { return 16; },
                                                class: 'icon-flip shrink-0 text-faint'
                                            })
                                        )
                                    )
                                })
                            )
                        })
                    ),
                    h('ul', { class: 'grid grid-cols-2 gap-3 lg:grid-cols-4', 'data-tiles': true },
                        h('li', {},
                            Panel({
                                to: '/admin/people',
                                pad: 'none',
                                class: 'h-full',
                                get label() { return accountsTile(); },
                                children: () => h('span', { class: TILE },
                                    h('span', { class: 'flex items-center gap-2 text-ui-xs font-semibold text-muted' },
                                        Icon({ name: 'people', get size() { return 16; } }),
                                        h('span', { 'data-tile-title': true }, () => locale.t('admin.overview.people'))
                                    ),
                                    h('span', { class: 'tally text-ui-3xl font-bold text-text', 'data-accounts': true },
                                        () => accounts()
                                    ),
                                    h('span', { class: 'text-ui-xs text-faint', 'data-joined': true },
                                        h('span', { class: 'tally' }, () => joined().count),
                                        ' ',
                                        () => joined().label
                                    )
                                )
                            })
                        ),
                        h('li', {},
                            Panel({
                                to: '/admin/live',
                                pad: 'none',
                                class: 'h-full',
                                get label() { return onlineTile(); },
                                children: () => h('span', { class: TILE },
                                    h('span', { class: 'flex items-center gap-2 text-ui-xs font-semibold text-muted' },
                                        Icon({ name: 'signal', get size() { return 16; } }),
                                        h('span', { 'data-tile-title': true }, () => locale.t('admin.section.live'))
                                    ),
                                    h('span', { class: 'tally text-ui-3xl font-bold text-text', 'data-online': true },
                                        () => online()
                                    ),
                                    h('span', { class: 'text-ui-xs text-faint', 'data-seen': true },
                                        h('span', { class: 'tally' }, () => seen().count),
                                        ' ',
                                        () => seen().label
                                    )
                                )
                            })
                        ),
                        h('li', {},
                            Panel({
                                to: '/admin/reports',
                                pad: 'none',
                                class: 'h-full',
                                get label() { return reportsTile(); },
                                children: () => h('span', { class: TILE },
                                    h('span', { class: 'flex items-center gap-2 text-ui-xs font-semibold text-muted' },
                                        Icon({ name: 'flag', get size() { return 16; } }),
                                        h('span', { 'data-tile-title': true },
                                            () => locale.t('admin.overview.tile.reports')
                                        )
                                    ),
                                    h('span',
                                        {
                                            'data-waiting': true,
                                            class: () => `tally text-ui-3xl font-bold ${ reported() ? 'text-gold' : 'text-text' }`
                                        },
                                        () => reports()
                                    ),
                                    h('span', { class: 'text-ui-xs text-faint' },
                                        () => locale.t('admin.overview.openReports')
                                    )
                                )
                            })
                        ),
                        h('li', {},
                            Panel({
                                get to() { return playable() ? '/admin/play?view=matches' : undefined; },
                                pad: 'none',
                                class: 'h-full',
                                get label() { return gamesTile(); },
                                children: () => h('span', { class: TILE },
                                    h('span', { class: 'flex items-center gap-2 text-ui-xs font-semibold text-muted' },
                                        Icon({ name: 'games', get size() { return 16; } }),
                                        h('span', { 'data-tile-title': true },
                                            () => locale.t('admin.overview.tile.games')
                                        )
                                    ),
                                    h('span', { class: 'tally text-ui-3xl font-bold text-text', 'data-playing': true },
                                        () => playing()
                                    ),
                                    h('span', { class: 'text-ui-xs text-faint', 'data-waiting-tables': true },
                                        h('span', { class: 'tally' }, () => tablesWaiting().count),
                                        ' ',
                                        () => tablesWaiting().label
                                    )
                                )
                            })
                        )
                    ),
                    h('div', { class: 'grid items-start gap-4 lg:grid-cols-3' },
                        Panel({
                            pad: 'none',
                            class: 'lg:col-span-2',
                            labelledBy: 'overview-games',
                            children: () => [
                                h('div',
                                    { class: 'flex items-center justify-between gap-3 border-b border-line px-4 py-3' },
                                    h('h2', { id: 'overview-games', class: 'text-ui-md font-semibold text-text' },
                                        () => locale.t('admin.overview.games')
                                    ),
                                    Show({
                                        get when() { return playable(); },
                                        children: () => Link({
                                            to: '/admin/play',
                                            get class() { return ROW_LINK; },
                                            'data-open-play': true,
                                            children: () => locale.t('admin.overview.openPlay')
                                        })
                                    })
                                ),
                                h('ul', { class: 'divide-y divide-line', 'data-games': true },
                                    For({
                                        get each() { return games(); },
                                        key: (one) => one.game,
                                        children: (game) => h('li',
                                            {
                                                class: 'flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3',
                                                'data-game': () => game().game
                                            },
                                            Show({
                                                get when() { return game().known; },
                                                fallback: () => h('span',
                                                    {
                                                        class: 'h-9 w-9 shrink-0 rounded-tile bg-raised',
                                                        'aria-hidden': 'true'
                                                    }
                                                ),
                                                children: (known) => GameIcon({
                                                    get game() { return known().id; },
                                                    class: 'h-9 w-9 shrink-0'
                                                })
                                            }),
                                            h('span',
                                                { class: 'flex min-w-[8rem] flex-1 flex-wrap items-center gap-2' },
                                                h('span', { class: 'text-ui-base font-semibold text-text' },
                                                    () => game().name
                                                ),
                                                Badge({
                                                    dot: true,
                                                    get text() { return game().status; },
                                                    get tone() { return game().tone; }
                                                })
                                            ),
                                            h('span', { class: 'w-full ps-12 sm:w-auto sm:ps-0' },
                                                h('span', { class: 'facts text-ui-xs text-muted' },
                                                    h('span', { 'data-matches': true },
                                                        h('span', { class: 'tally' }, () => game().matches.count),
                                                        ' ',
                                                        () => game().matches.label
                                                    ),
                                                    h('span', { 'data-tables': true },
                                                        h('span', { class: 'tally' }, () => game().tables.count),
                                                        ' ',
                                                        () => game().tables.label
                                                    )
                                                )
                                            )
                                        )
                                    })
                                )
                            ]
                        }),
                        Panel({
                            pad: 'none',
                            labelledBy: 'overview-people',
                            children: () => [
                                h('div',
                                    { class: 'flex items-center justify-between gap-3 border-b border-line px-4 py-3' },
                                    h('h2', { id: 'overview-people', class: 'text-ui-md font-semibold text-text' },
                                        () => locale.t('admin.overview.people')
                                    ),
                                    Link({
                                        to: '/admin/people',
                                        get class() { return ROW_LINK; },
                                        children: () => locale.t('admin.overview.openPeople')
                                    })
                                ),
                                h('ul',
                                    {
                                        class: 'flex flex-col gap-2 px-4 py-3 text-ui-base text-muted',
                                        'data-facts': true
                                    },
                                    h('li', { 'data-fact': 'week' },
                                        h('span', { class: 'tally font-semibold text-text' }, () => week().count),
                                        ' ',
                                        () => week().label
                                    ),
                                    h('li', {},
                                        Link({
                                            to: '/admin/people?list=suspended',
                                            get class() { return LISTED; },
                                            'data-suspended': true,
                                            children: () => [
                                                h('span', { class: 'tally' }, () => suspended().count),
                                                () => ` ${ suspended().label }`
                                            ]
                                        })
                                    ),
                                    h('li', {},
                                        Link({
                                            to: '/admin/people?list=minors',
                                            get class() { return LISTED; },
                                            'data-minors': true,
                                            children: () => [
                                                h('span', { class: 'tally' }, () => minors().count),
                                                () => ` ${ minors().label }`
                                            ]
                                        })
                                    )
                                )
                            ]
                        }),
                        Show({
                            get when() { return moneyShown(); },
                            children: () => Panel({
                                pad: 'none',
                                labelledBy: 'overview-money',
                                children: () => [
                                    h('div',
                                        {
                                            class: 'flex items-center justify-between gap-3 border-b border-line px-4 py-3'
                                        },
                                        h('h2', { id: 'overview-money', class: 'text-ui-md font-semibold text-text' },
                                            () => locale.t('admin.section.money')
                                        ),
                                        Link({
                                            to: '/admin/money',
                                            get class() { return ROW_LINK; },
                                            children: () => locale.t('admin.overview.openMoney')
                                        })
                                    ),
                                    Show({
                                        get when() { return funded(); },
                                        children: () => h('section',
                                            {
                                                class: 'flex flex-col gap-2 px-4 py-3',
                                                'aria-labelledby': 'overview-paid'
                                            },
                                            h('h3',
                                                { id: 'overview-paid', class: 'text-ui-xs font-semibold text-faint' },
                                                () => locale.t('admin.overview.money')
                                            ),
                                            h('ul',
                                                {
                                                    class: 'flex flex-col gap-2 text-ui-base text-muted',
                                                    'data-money': true
                                                },
                                                h('li', { 'data-in-play': true },
                                                    h('span', { class: 'tally text-ui-xl font-bold text-madder' },
                                                        () => inPlay()
                                                    ),
                                                    ' ',
                                                    () => locale.t('admin.overview.inPlay')
                                                ),
                                                h('li', { 'data-paid-playing': true },
                                                    h('span', { class: 'tally font-semibold text-text' },
                                                        () => paidPlaying().count
                                                    ),
                                                    ' ',
                                                    () => paidPlaying().label
                                                ),
                                                h('li',
                                                    {
                                                        'data-paid-stuck': true,
                                                        class: () => owed() ? 'font-semibold text-danger' : ''
                                                    },
                                                    h('span', { class: 'tally' }, () => paidStuck().count),
                                                    ' ',
                                                    () => paidStuck().label
                                                )
                                            )
                                        )
                                    }),
                                    Show({
                                        get when() { return selling(); },
                                        children: () => h('section',
                                            {
                                                class: 'flex flex-col gap-2 border-t border-line px-4 py-3 first:border-t-0',
                                                'aria-labelledby': 'overview-shop',
                                                'data-shop-sales': true
                                            },
                                            h('div', { class: 'flex items-center justify-between gap-3' },
                                                h('h3',
                                                    {
                                                        id: 'overview-shop',
                                                        class: 'text-ui-xs font-semibold text-faint'
                                                    },
                                                    () => locale.t('admin.overview.shop')
                                                ),
                                                Link({
                                                    to: '/admin/shop?view=orders',
                                                    get class() { return ROW_LINK; },
                                                    children: () => locale.t('admin.overview.openOrders')
                                                })
                                            ),
                                            h('ul', { class: 'flex flex-col gap-2 text-ui-base text-muted' },
                                                h('li', { 'data-sold': 'day' },
                                                    h('span', { class: 'tally text-ui-xl font-bold text-text' },
                                                        () => soldToday()
                                                    ),
                                                    ' ',
                                                    () => locale.t('admin.overview.soldToday')
                                                ),
                                                h('li', { 'data-sold': 'week' },
                                                    h('span', { class: 'tally font-semibold text-text' },
                                                        () => soldWeek()
                                                    ),
                                                    ' ',
                                                    () => locale.t('admin.overview.soldWeek')
                                                ),
                                                h('li', { 'data-sold': 'all' },
                                                    h('span', { class: 'tally font-semibold text-text' },
                                                        () => soldAll()
                                                    ),
                                                    ' ',
                                                    () => locale.t('admin.overview.soldAll')
                                                ),
                                                h('li',
                                                    {
                                                        'data-sold': 'undelivered',
                                                        class: () => unpaidFor()
                                                            ? 'font-semibold text-danger'
                                                            : ''
                                                    },
                                                    h('span', { class: 'tally' }, () => undelivered().count),
                                                    ' ',
                                                    () => undelivered().label
                                                )
                                            )
                                        )
                                    })
                                ]
                            })
                        }),
                        Show({
                            get when() { return paying(); },
                            children: () => Panel({
                                pad: 'none',
                                get class() { return payoutsSpan(); },
                                labelledBy: 'overview-payouts',
                                children: () => [
                                    h('div',
                                        {
                                            class: 'flex items-center justify-between gap-3 border-b border-line px-4 py-3'
                                        },
                                        h('h2',
                                            {
                                                id: 'overview-payouts',
                                                tabindex: '-1',
                                                class: 'text-ui-md font-semibold text-text'
                                            },
                                            () => locale.t('admin.overview.payouts')
                                        ),
                                        Link({
                                            to: '/admin/money',
                                            get class() { return ROW_LINK; },
                                            children: () => locale.t('admin.overview.openMoney')
                                        })
                                    ),
                                    h('dl', { class: 'flex flex-wrap gap-px bg-line' },
                                        Show({
                                            get when() { return payStuckShown(); },
                                            children: () => h('div', { class: 'flex grow basis-48 flex-col gap-1 bg-field px-4 py-3' },
                                                h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                    () => locale.t('admin.overview.payouts.stuck')
                                                ),
                                                h('dd',
                                                    {
                                                        'data-pay-stuck': true,
                                                        class: () => `tally text-ui-xl font-bold ${ payStuckTone() }`
                                                    },
                                                    () => payStuck()
                                                )
                                            )
                                        }),
                                        Show({
                                            get when() { return marketsShown(); },
                                            children: () => h('div', { class: 'flex grow basis-48 flex-col gap-1 bg-field px-4 py-3' },
                                                h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                    () => locale.t('admin.overview.payouts.markets')
                                                ),
                                                h('dd',
                                                    {
                                                        'data-markets-due': true,
                                                        class: () => `tally text-ui-xl font-bold ${ marketsTone() }`
                                                    },
                                                    () => marketsCount()
                                                ),
                                                h('dd', { class: 'text-ui-xs text-faint', 'data-markets-oldest': true },
                                                    () => marketsOldest()
                                                )
                                            )
                                        }),
                                        h('div', { class: 'flex grow basis-48 flex-col gap-1 bg-field px-4 py-3' },
                                            h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                () => locale.t('admin.overview.payouts.locks')
                                            ),
                                            h('dd',
                                                {
                                                    'data-locks': true,
                                                    class: () => `tally text-ui-xl font-bold ${ locksTone() }`
                                                },
                                                () => locks()
                                            )
                                        ),
                                        h('div', { class: 'flex grow basis-48 flex-col gap-1 bg-field px-4 py-3' },
                                            h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                () => locale.t('admin.overview.payouts.chain')
                                            ),
                                            h('dd',
                                                {
                                                    'data-chain': true,
                                                    class: () => `text-ui-base font-semibold ${ chainTone() }`
                                                },
                                                () => chainSaid()
                                            )
                                        ),
                                        Show({
                                            get when() { return checksShown(); },
                                            children: () => h('div', { class: 'flex grow basis-48 flex-col gap-1 bg-field px-4 py-3' },
                                                h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                    () => locale.t('admin.overview.payouts.checks')
                                                ),
                                                h('dd',
                                                    {
                                                        'data-checks-open': true,
                                                        class: () => `tally text-ui-xl font-bold ${ checksTone() }`
                                                    },
                                                    () => checksCount()
                                                ),
                                                h('dd', { class: 'text-ui-xs text-faint', 'data-checks-oldest': true },
                                                    () => checksOldest()
                                                )
                                            )
                                        }),
                                        h('div', { class: 'flex basis-full flex-col gap-1.5 bg-field px-4 py-3' },
                                            h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                () => locale.t('admin.overview.payouts.failing')
                                            ),
                                            Show({
                                                get when() { return stalled(); },
                                                fallback: () => h('dd', { class: 'text-ui-base text-muted', 'data-failing': 'none' },
                                                    () => locale.t('admin.overview.payouts.failingNone')
                                                ),
                                                children: () => h('dd', {},
                                                    h('ul', { class: 'flex flex-col gap-1', 'data-failing': true },
                                                        For({
                                                            get each() { return workers(); },
                                                            key: (one) => one.key,
                                                            children: (worker) => h('li',
                                                                {
                                                                    class: 'flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-ui-base',
                                                                    'data-worker': () => worker().key
                                                                },
                                                                h('span', { class: 'font-semibold text-danger' },
                                                                    () => worker().name
                                                                ),
                                                                ' ',
                                                                h('span', { class: 'text-ui-xs text-muted' },
                                                                    () => worker().said
                                                                )
                                                            )
                                                        })
                                                    )
                                                )
                                            })
                                        )
                                    )
                                ]
                            })
                        }),
                        Show({
                            get when() { return watched(); },
                            children: () => Panel({
                                pad: 'none',
                                get class() { return serverSpan(); },
                                labelledBy: 'overview-server',
                                children: () => [
                                    h('div',
                                        {
                                            class: 'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line px-4 py-3'
                                        },
                                        h('h2',
                                            {
                                                id: 'overview-server',
                                                tabindex: '-1',
                                                class: 'text-ui-md font-semibold text-text'
                                            },
                                            () => locale.t('admin.overview.server')
                                        ),
                                        h('span', { class: 'text-ui-sm text-muted', 'data-uptime': true },
                                            () => uptime()
                                        )
                                    ),
                                    h('dl', { class: 'grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-3' },
                                        h('div', { class: 'flex flex-col gap-1 bg-field px-4 py-3' },
                                            h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                () => locale.t('admin.overview.memory')
                                            ),
                                            h('dd', { class: 'text-ui-base text-text', 'data-memory': true },
                                                () => memory()
                                            )
                                        ),
                                        h('div', { class: 'flex flex-col gap-1.5 bg-field px-4 py-3' },
                                            h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                () => locale.t('admin.overview.loop')
                                            ),
                                            h('dd', { class: 'text-ui-base text-text', 'data-loop': true },
                                                () => loop()
                                            ),
                                            h('dd',
                                                {
                                                    class: 'h-1.5 overflow-hidden rounded-full bg-sunk',
                                                    'aria-hidden': 'true'
                                                },
                                                h('span',
                                                    {
                                                        class: 'block h-full rounded-full bg-accent',
                                                        style: () => `inline-size: ${ loopShare() }`
                                                    }
                                                )
                                            )
                                        ),
                                        h('div', { class: 'flex flex-col gap-1.5 bg-field px-4 py-3' },
                                            h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                () => locale.t('admin.overview.pool')
                                            ),
                                            h('dd', { class: 'text-ui-base text-text', 'data-pool': true },
                                                () => pool()
                                            ),
                                            h('dd',
                                                {
                                                    class: 'h-1.5 overflow-hidden rounded-full bg-sunk',
                                                    'aria-hidden': 'true'
                                                },
                                                h('span',
                                                    {
                                                        class: 'block h-full rounded-full bg-accent',
                                                        style: () => `inline-size: ${ poolShare() }`
                                                    }
                                                )
                                            )
                                        ),
                                        h('div', { class: 'flex flex-col gap-1 bg-field px-4 py-3' },
                                            h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                () => locale.t('admin.overview.sockets')
                                            ),
                                            h('dd', { class: 'tally text-ui-base text-text', 'data-sockets': true },
                                                () => sockets()
                                            )
                                        ),
                                        h('div', { class: 'flex flex-col gap-1 bg-field px-4 py-3 sm:col-span-2' },
                                            h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                () => locale.t('admin.overview.hour')
                                            ),
                                            h('dd',
                                                {
                                                    'data-hour': true,
                                                    class: () => `text-ui-base ${ failing() ? 'text-danger' : 'text-text' }`
                                                },
                                                () => hour()
                                            )
                                        ),
                                        Show({
                                            get when() { return measured(); },
                                            children: () => [
                                                h('div', { class: 'flex flex-col gap-1 bg-field px-4 py-3' },
                                                    h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                        () => locale.t('admin.overview.socketsHour')
                                                    ),
                                                    h('dd',
                                                        { class: 'text-ui-base text-text', 'data-sockets-hour': true },
                                                        () => socketsHour()
                                                    ),
                                                    h('dd',
                                                        {
                                                            class: 'flex flex-wrap gap-1.5 text-ui-xs text-muted',
                                                            'data-closes': true
                                                        },
                                                        For({
                                                            get each() { return closes(); },
                                                            key: (one) => one.key,
                                                            children: (close) => h('span',
                                                                {
                                                                    dir: 'ltr',
                                                                    class: () => `${ CHIP } font-mono`,
                                                                    'data-close': () => close().key
                                                                },
                                                                () => close().said
                                                            )
                                                        }),
                                                        For({
                                                            get each() { return refusals(); },
                                                            key: (one) => one.key,
                                                            children: (refusal) => h('span',
                                                                { class: CHIP, 'data-refusal': () => refusal().key },
                                                                () => refusal().said
                                                            )
                                                        })
                                                    )
                                                ),
                                                h('div', { class: 'flex flex-col gap-1 bg-field px-4 py-3' },
                                                    h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                        () => locale.t('admin.overview.outbox')
                                                    ),
                                                    h('dd', { class: 'text-ui-base text-text', 'data-outbox': true },
                                                        () => outbox()
                                                    )
                                                ),
                                                h('div',
                                                    {
                                                        class: 'flex flex-col gap-1 bg-field px-4 py-3 sm:col-span-2 xl:col-span-1'
                                                    },
                                                    h('dt', { class: 'text-ui-xs font-semibold text-muted' },
                                                        () => locale.t('admin.overview.delivery')
                                                    ),
                                                    Show({
                                                        get when() { return delivered(); },
                                                        fallback: () => h('dd',
                                                            {
                                                                class: 'text-ui-base text-muted',
                                                                'data-delivery': 'none'
                                                            },
                                                            () => locale.t('admin.overview.deliveryNone')
                                                        ),
                                                        children: () => [
                                                            h('dd',
                                                                {
                                                                    'data-delivery': true,
                                                                    class: () => `text-ui-base ${ slow() ? 'text-danger' : 'text-text' }`
                                                                },
                                                                () => deliveryValue()
                                                            ),
                                                            h('dd',
                                                                { class: 'text-ui-xs text-faint', 'data-frames': true },
                                                                () => deliveryFrames()
                                                            )
                                                        ]
                                                    })
                                                )
                                            ]
                                        })
                                    ),
                                    Show({
                                        get when() { return measured(); },
                                        children: () => [
                                            h('div', { class: 'flex flex-col gap-2 border-t border-line px-4 py-3' },
                                                h('h3', { class: 'text-ui-sm font-semibold text-text' },
                                                    () => locale.t('admin.overview.families')
                                                ),
                                                Show({
                                                    get when() { return asked(); },
                                                    fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-families': 'none' },
                                                        () => locale.t('admin.overview.familiesNone')
                                                    ),
                                                    children: () => h('ul',
                                                        {
                                                            class: 'grid gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-3',
                                                            'data-families': true
                                                        },
                                                        For({
                                                            get each() { return families(); },
                                                            key: (one) => one.key,
                                                            children: (family) => h('li',
                                                                {
                                                                    class: 'flex items-baseline justify-between gap-3 py-0.5 text-ui-xs',
                                                                    'data-family': () => family().key
                                                                },
                                                                h('span',
                                                                    {
                                                                        class: () => family().name.code
                                                                            ? 'font-mono text-text'
                                                                            : 'text-text',
                                                                        dir: () => family().name.dir
                                                                    },
                                                                    () => family().name.text
                                                                ),
                                                                ' ',
                                                                h('span', { class: () => family().tone },
                                                                    () => family().said
                                                                )
                                                            )
                                                        })
                                                    )
                                                })
                                            ),
                                            h('div', { class: 'flex flex-col gap-2 border-t border-line px-4 py-3' },
                                                h('div',
                                                    {
                                                        class: 'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'
                                                    },
                                                    h('h3', { class: 'text-ui-sm font-semibold text-text' },
                                                        () => locale.t('admin.overview.queues')
                                                    ),
                                                    Show({
                                                        get when() { return sampled(); },
                                                        children: () => h('span',
                                                            { class: 'text-ui-xs text-faint', 'data-sampled': true },
                                                            () => locale.t('admin.overview.sampled'),
                                                            ' ',
                                                            When({ get at() { return sampledAt(); } })
                                                        )
                                                    })
                                                ),
                                                Show({
                                                    get when() { return queued(); },
                                                    fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-queues': 'none' },
                                                        () => locale.t('admin.overview.queuesNone')
                                                    ),
                                                    children: () => h('ul', { class: 'flex flex-col gap-1', 'data-queues': true },
                                                        For({
                                                            get each() { return queues(); },
                                                            key: (one) => one.key,
                                                            children: (queue) => h('li',
                                                                {
                                                                    class: 'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-ui-xs',
                                                                    'data-queue': () => queue().key
                                                                },
                                                                h('span', { class: 'text-text' }, () => queue().name),
                                                                ' ',
                                                                h('span', { class: () => queue().tone },
                                                                    () => queue().said
                                                                )
                                                            )
                                                        })
                                                    )
                                                })
                                            ),
                                            Show({
                                                get when() { return marketsRun(); },
                                                children: () => h('div',
                                                    { class: 'flex flex-col gap-2 border-t border-line px-4 py-3' },
                                                    h('h3', { class: 'text-ui-sm font-semibold text-text' },
                                                        () => locale.t('admin.overview.moves')
                                                    ),
                                                    Show({
                                                        get when() { return moved(); },
                                                        fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-moves': 'none' },
                                                            () => locale.t('admin.overview.movesNone')
                                                        ),
                                                        children: () => h('p',
                                                            {
                                                                class: 'flex flex-wrap gap-1.5 text-ui-xs text-muted',
                                                                'data-moves': true
                                                            },
                                                            For({
                                                                get each() { return moves(); },
                                                                key: (one) => one.key,
                                                                children: (move) => h('span',
                                                                    { class: CHIP, 'data-move': () => move().key },
                                                                    () => move().said
                                                                )
                                                            })
                                                        )
                                                    })
                                                )
                                            })
                                        ]
                                    }),
                                    h('div', { class: 'flex flex-col gap-2 border-t border-line px-4 py-3' },
                                        h('h3', { class: 'text-ui-sm font-semibold text-text' },
                                            () => locale.t('admin.overview.failures')
                                        ),
                                        Show({
                                            get when() { return listed(); },
                                            fallback: () => h('p', { class: 'text-ui-sm text-muted', 'data-failures': 'none' },
                                                () => locale.t('admin.overview.noFailures')
                                            ),
                                            children: () => h('ul', { class: 'divide-y divide-line', 'data-failures': true },
                                                For({
                                                    get each() { return failures(); },
                                                    key: (one) => one.key,
                                                    children: (failure) => h('li',
                                                        {
                                                            class: 'flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-ui-xs'
                                                        },
                                                        h('span',
                                                            {
                                                                class: 'tally rounded-control bg-danger/15 px-1.5 py-0.5 font-semibold text-danger'
                                                            },
                                                            () => failure().status
                                                        ),
                                                        h('span',
                                                            {
                                                                class: 'min-w-0 flex-1 break-all font-mono text-text',
                                                                dir: 'ltr'
                                                            },
                                                            () => failure().said
                                                        ),
                                                        h('span', { class: 'text-faint' },
                                                            When({ get at() { return failure().at; } })
                                                        )
                                                    )
                                                })
                                            )
                                        })
                                    )
                                ]
                            })
                        })
                    )
                )
            })
        );
    });
}
