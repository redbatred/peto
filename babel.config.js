module.exports = function (api) {
  api.cache(true);
  return {
    // `unstable_transformImportMeta` rewrites `import.meta` (used by some ESM
    // deps like zustand) so the classic-script web bundle doesn't throw
    // "Cannot use 'import.meta' outside a module" at runtime.
    presets: [['babel-preset-expo', { worklets: false, unstable_transformImportMeta: true }]],
    plugins: [
      // Reanimated must be listed last.
      'react-native-reanimated/plugin',
    ],
  };
};
