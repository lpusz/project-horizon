/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular imports make modules impossible to reason about.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-cross-feature-repository',
      severity: 'error',
      comment:
        'A feature talks to another feature only through its exported service, never its repository.',
      from: { path: '^src/([^/]+)/' },
      to: { path: '^src/(?!\\1/)[^/]+/.*\\.repository\\.ts$' },
    },
    {
      name: 'no-cross-feature-schema-outside-schema-files',
      severity: 'error',
      comment:
        'Only *.schema.ts files may import another feature\'s tables (for foreign keys); services and controllers may not.',
      from: { path: '^src/([^/]+)/', pathNot: '\\.schema\\.ts$' },
      to: { path: '^src/(?!\\1/)[^/]+/.*\\.schema\\.ts$' },
    },
    {
      name: 'no-src-to-test',
      severity: 'error',
      from: { path: '^src' },
      to: { path: '^test' },
    },
    {
      name: 'no-prod-to-dev-dependency',
      severity: 'error',
      from: { path: '^src', pathNot: '\\.spec\\.ts$' },
      to: { dependencyTypes: ['npm-dev'] },
    },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.json' },
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.spec\\.ts$' },
  },
};
