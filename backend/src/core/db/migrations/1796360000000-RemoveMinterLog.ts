import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * NFTs are gone, and with them the minter desk: the staff log rows of its two kinds go before the
 * CHECK rewritten after this stops allowing them, or that rewrite would fail on the rows and stop the start.
 *
 * `down` has nothing to give back: the rows are not kept.
 */
export class RemoveMinterLog1796360000000 implements MigrationInterface
{
    name = 'RemoveMinterLog1796360000000';

    async up(runner: QueryRunner)
    {
        await runner.query(`delete from staff_actions where kind in ('minter-grant', 'minter-revoke')`);
    }

    async down()
    {
        // The deleted rows cannot be written back.
    }
}
