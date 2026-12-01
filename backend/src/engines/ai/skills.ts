/** How system players are graded, and what the AI runtime reports of itself. Pure: no clock, no randomness, no database. */

/** How well a system player plays, lowest first. It changes real decision quality, never adds blunders. */
export const SKILLS = ['casual', 'intermediate', 'advanced', 'semi-pro'] as const;

export type Skill = (typeof SKILLS)[number];

export const isSkill = (value: unknown): value is Skill => typeof value === 'string' && (SKILLS as readonly string[]).includes(value);

/** What the AI runtime has done since the process started, for the admin page. */
export interface AiFigures
{
    decisions: number;
    averageMs: number;
    worstMs: number;
    fallbacks: number;
    errors: { at: string; game: string; matchId: string; message: string }[];
}

/** Until the runtime is wired in, and whenever it has not decided anything yet. */
export const noAiFigures = (): AiFigures => ({ decisions: 0, averageMs: 0, worstMs: 0, fallbacks: 0, errors: [] });
