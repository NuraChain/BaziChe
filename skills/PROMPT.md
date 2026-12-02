# The prompt that writes these skills

Run it again whenever the backend's structure changes, so the skills and `AGENTS.md` say what the code does.

```
You are working in the Baziche repo, backend only (backend/src). Build the agent skills the backend needs,
and keep AGENTS.md in sync with them.

1. Read before writing. Never read a file over ~1000 lines whole: grep it or read the range you need. Every fact you write must come from code or docs you opened in this run; name its file.
2. Write one folder per skill under skills/<name>/SKILL.md, with frontmatter
   ---
   name: <name, equal to the folder>
   description: <one sentence: what it covers and WHEN an agent should load it>
   ---
   and a body of short sections: what to know, the steps for the common change, the specs that will catch a
   mistake, and the commands to run. Facts and file paths, no filler, about 150 lines at most.
   The skills:
   - backend-module: an API module's files, import rules, wiring a route or a module, auth, errors, contract.ts
   - backend-database: entities, what a start does to the database, migrations, seeds
   - backend-realtime: socket frames, their parsing and limits, handlers, the hub, live notices
   - backend-jobs: background passes (Services.jobs, start/jobs.ts) and the shutdown
   - backend-engines: the Engine contract, pure rules, AI agents, adding a game
   - backend-testing: vitest modes, where specs live, Postgres specs, source-text specs, slow specs
   - backend-config: env vars, .env.example, logging, ops/monitor, the dev/ boundary
   - backend-runtime: the build, main.ts and start/, the reverse-proxy contract
   Add a skill only when a change in the backend needs knowledge none of these holds; remove one whose subject
   is gone.
   skills/frontend-ui and AGENTS.md's Frontend section are not this prompt's: keep them as they are, and keep
   frontend-ui's row in the table.
3. Write the root AGENTS.md with a Backend section: the commands (npm run backend:test, backend:test:ws,
   check:full, build, backend:migration:new), the hard rules
   (the database changes only at a server start; contract.ts and *.contract.ts stay pure; entities and migrations are registered by hand; engines' rules are
   pure; Postgres specs are opt-in; one commit per concern, no Co-Authored-By), and a table
   | Skill | Path | Use when |, one row per skill, "Use when" equal to the skill's description.
4. Make CLAUDE.md at the root a single line: @AGENTS.md
5. Keep them in sync: backend/src/tests/agents-skills.spec.ts fails when a skill folder and AGENTS.md disagree
   (a skill missing from the table, a row with no skill, a description that differs, a name not equal to its
   folder).
6. Verify: npm run check:full, then npx vitest run src/tests/agents-skills.spec.ts in backend. Then check that
   every file path named in a skill exists (extract the backtick paths and stat them).
7. Commit in two: "docs: backend skills and AGENTS.md" (skills, AGENTS.md, CLAUDE.md if tracked) and
   "test(backend): AGENTS.md and the skills say the same" (the spec). Don't push.
```
