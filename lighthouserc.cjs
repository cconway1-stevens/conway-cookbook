module.exports = {
  ci: {
    collect: {
      staticDistDir: 'dist',
      url: ['http://localhost/', 'http://localhost/recipes/apple-crumble-pie/', 'http://localhost/menu/', 'http://localhost/privacy/', 'http://localhost/terms/'],
      numberOfRuns: 1,
    },
    assert: { assertions: { 'errors-in-console': 'warn', 'largest-contentful-paint': 'warn', 'categories:accessibility': ['warn', { minScore: 0.9 }] } },
    upload: { target: 'filesystem', outputDir: '.lighthouseci/reports' },
  },
};
