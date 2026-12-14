/** Local-backend integration run. See integration/README.md. Not part of `npm test`. */
module.exports = {
  preset: 'jest-expo',
  rootDir: '..',
  testMatch: ['<rootDir>/integration/**/*.itest.ts'],
  testTimeout: 120000,
};
