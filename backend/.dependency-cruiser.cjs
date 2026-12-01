/**
 * The module boundaries of backend/src (see ARCHITECTURE.md), checked by `npm run check`.
 *
 * Paths are relative to backend/. Type-only imports are imports too: a type pulls its file into the
 * browser's typecheck as surely as a value does, so only the rules that say so let them through.
 */
const MODULE_SURFACE = ['^src/api/[^/]+/index\\.ts$', '^src/api/([^/]+)/[^/]+\\.contract\\.ts$'];

module.exports = {
    forbidden: [
        {
            name: 'module-through-its-surface',
            comment: 'A module reaches another module only through its index.ts or its <module>.contract.ts.',
            severity: 'error',
            from: { path: '^src/api/([^/]+)/' },
            to: { path: '^src/api/[^/]+/', pathNot: ['^src/api/$1/', ...MODULE_SURFACE] }
        },
        {
            name: 'browser-safe-takes-contracts',
            comment: 'Schemas, types, rules, routes and contracts are in the browser\'s typecheck: they take other modules only through their contracts, never an index (which reaches entities).',
            severity: 'error',
            from: { path: '^src/api/[^/]+/.+\\.(schema|types|rules|policy|refusals|routes|contract)\\.ts$' },
            to: { path: '^src/api/[^/]+/index\\.ts$' }
        },
        {
            name: 'contract-is-browser-safe',
            comment: 'Nothing the browser reaches through contract.ts may lead to an entity, TypeORM or Node.',
            severity: 'error',
            from: { path: '^src/contract\\.ts$' },
            to: { path: ['\\.entity\\.ts$', '(^|/)node_modules/typeorm/', '^src/core/(db|compose)'], reachable: true }
        },
        {
            name: 'contract-is-the-browsers',
            comment: 'contract.ts is the frontend\'s door to the backend; the backend itself imports what it means directly.',
            severity: 'error',
            from: { path: '^src/', pathNot: '^src/contract\\.ts$' },
            to: { path: '^src/contract\\.ts$' }
        },
        {
            name: 'engines-are-pure',
            comment: 'Game logic knows nothing of modules, the database, HTTP or TypeORM.',
            severity: 'error',
            from: { path: '^src/engines/' },
            to: { path: ['^src/api/', '^src/core/(db|http)/', '^src/core/compose\\.ts$', '(^|/)node_modules/typeorm/'] }
        },
        {
            name: 'core-below-modules',
            comment: 'core/ does not import modules. The composition root and the entity list are the two files that must; core/realtime carries the modules\' frames and so may take their types, from their contracts.',
            severity: 'error',
            from: { path: '^src/core/', pathNot: ['^src/core/compose\\.ts$', '^src/core/db/entities\\.ts$'] },
            to: { path: '^src/api/', pathNot: '^src/api/([^/]+)/[^/]+\\.contract\\.ts$' }
        },
        {
            name: 'core-takes-only-module-types',
            comment: 'Where core/ names a module at all, it is for a type.',
            severity: 'error',
            from: { path: '^src/core/', pathNot: ['^src/core/compose\\.ts$', '^src/core/db/entities\\.ts$'] },
            to: { path: '^src/api/', dependencyTypesNot: ['type-only'] }
        }
    ],
    options: {
        doNotFollow: { path: 'node_modules' },
        tsPreCompilationDeps: true,
        tsConfig: { fileName: 'tsconfig.json' },
        enhancedResolveOptions: { extensions: ['.ts', '.js'] },
        exclude: { path: '^src/.*__tests__/' }
    }
};
