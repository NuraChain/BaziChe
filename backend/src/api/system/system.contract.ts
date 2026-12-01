/**
 * What the system module lets the browser and other modules' schemas see: its schemas, the types
 * they infer, its port and its rules. Nothing here reaches the database; another module's schemas,
 * types and routes import this file rather than `index.ts`, so the browser's typecheck never meets
 * a decorated entity.
 */
export { type Held, systemRefusal } from './system.guard.ts';
export {
    type AiFigures,
    gameOn,
    isSkill,
    noAiFigures,
    POOL_LEAST,
    POOL_MOST,
    type Skill,
    SKILLS,
    STYLE_MOST,
    SYSTEM_DEFAULTS,
    type SystemConfig,
    systemConfigOf,
    systemConfigText,
    WAIT_LEAST,
    WAIT_MOST
} from './system.rules.ts';
export { hasSystemSeat, isSystem, notSystem } from './system.sql.ts';
