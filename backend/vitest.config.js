const { defineConfig } = require('vitest/config');

module.exports = defineConfig({
  test: {
    globals: true,
    environment: 'node',
    hookTimeout: 60000,
    testTimeout: 60000,
    fileParallelism: false,
  },
});
