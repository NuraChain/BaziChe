/** The most characters a table's name may have. */
export const TABLE_NAME_MAX = 16;

/**
 * What a table's name may be made of: English letters, digits and the underscore, 1 to 16 of them.
 * A name is read in a lobby list and said out loud across a room, so it keeps to characters every
 * keyboard has and no script mixes with its neighbours.
 */
export const TABLE_NAME = /^[A-Za-z0-9_]{1,16}$/;
