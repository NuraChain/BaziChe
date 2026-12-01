import type { DataSource } from 'typeorm';
import { RUNGS } from '../api/profile/profile.contract.ts';
import { BUNDLES, FEATURED_FIRST, LOOKS, SHOP_COLLECTIONS } from '../api/shop/shop.contract.ts';
import { GAME_SEEDS } from '../api/games/games.contract.ts';

/**
 * Upserts the catalogue.
 *
 * `status` is deliberately NOT overwritten on conflict. An operator who flipped a game to
 * `disabled` in production did so for a reason, and a deploy must not quietly re-enable it.
 *
 * The consequence is worth stating plainly, because it will surprise someone: the `status` in the
 * array below is an INITIAL value only. It applies the first time a row is written and never
 * again. Changing a game's status on a database that already has it is a deliberate act - a
 * switch in the admin's Play section, written to the staff's log with its reason - not a redeploy.
 *
 * Every other column is definition and is brought back in line on every boot.
 *
 * The shop is the same rule twice over: a look's price, its sale and its status are the staff's
 * (Admin › Shop), so the seed writes each look and bundle of `api/shop/shop.catalogue.ts` once,
 * at its tier's price and on sale, and never touches it again; and it features the first
 * collection only on the day the collections are first written.
 */
export async function seedReference(db: DataSource)
{
    await db.transaction(async (tx) =>
    {
        await tx.query(`select pg_advisory_xact_lock(hashtext('nura:seed'))`);

        for (const [index, game] of GAME_SEEDS.entries())
        {
            await tx.query(
                `insert into games
                    (id, slug, name_key, blurb_key, category_key, category, min_players, max_players, status, sort_order)
                 values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 on conflict (id) do update set
                    slug = excluded.slug,
                    name_key = excluded.name_key,
                    blurb_key = excluded.blurb_key,
                    category_key = excluded.category_key,
                    category = excluded.category,
                    min_players = excluded.min_players,
                    max_players = excluded.max_players,
                    sort_order = excluded.sort_order`,
                [
                    game.id,
                    game.slug,
                    `games.${ game.id }.name`,
                    `games.${ game.id }.blurb`,
                    `games.category.${ game.category }`,
                    game.category,
                    game.minPlayers,
                    game.maxPlayers,
                    game.status,
                    index
                ]
            );

            await tx.query(
                `insert into game_rules
                    (game_id, seats, modes, targets, stakes, partners, has_cube, has_blinds, clocks)
                 values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                 on conflict (game_id) do update set
                    seats = excluded.seats,
                    modes = excluded.modes,
                    targets = excluded.targets,
                    stakes = excluded.stakes,
                    partners = excluded.partners,
                    has_cube = excluded.has_cube,
                    has_blinds = excluded.has_blinds,
                    clocks = excluded.clocks`,
                [
                    game.id,
                    game.seats,
                    game.modes,
                    game.targets,
                    game.stakes,
                    game.partners,
                    game.hasCube,
                    game.hasBlinds,
                    game.clocks
                ]
            );
        }

        await tx.query(
            `insert into achievements (id, name_en, name_fa, blurb_en, blurb_fa, icon, tier, sort_order)
             select * from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::smallint[])
             on conflict (id) do update set
                name_en = excluded.name_en,
                name_fa = excluded.name_fa,
                blurb_en = excluded.blurb_en,
                blurb_fa = excluded.blurb_fa,
                icon = excluded.icon,
                tier = excluded.tier,
                sort_order = excluded.sort_order`,
            [
                RUNGS.map((rung) => rung.id),
                RUNGS.map((rung) => rung.nameEn),
                RUNGS.map((rung) => rung.nameFa),
                RUNGS.map((rung) => rung.blurbEn),
                RUNGS.map((rung) => rung.blurbFa),
                RUNGS.map((rung) => rung.icon),
                RUNGS.map((rung) => rung.tier),
                RUNGS.map((_, index) => index)
            ]
        );

        await tx.query(`delete from achievements where id <> all($1::text[])`, [RUNGS.map((rung) => rung.id)]);

        const items = [...LOOKS, ...BUNDLES];

        // Raw for `insert ... select` over `unnest` with `on conflict do nothing`, which no repository says in one statement.
        await tx.query(
            `insert into shop_items (id, price, status)
             select id, price, 'on-sale' from unnest($1::text[], $2::numeric[]) as item(id, price)
             on conflict (id) do nothing`,
            [items.map((item) => item.id), items.map((item) => item.price.toString())]
        );

        await tx.query(
            `insert into shop_collections (id, featured_at)
             select id, case when id = $2 then now() end from unnest($1::text[]) as collection(id)
             on conflict (id) do nothing`,
            [SHOP_COLLECTIONS, FEATURED_FIRST]
        );
    });
}
