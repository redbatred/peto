// Metro configuration for Peto.
// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// ── Web: force zustand to its CommonJS build ───────────────────────────────
// zustand's ESM build (zustand/esm/*.mjs) uses `import.meta.env`, which Metro
// resolves for the web platform via package `exports`. The web bundle is loaded
// as a classic <script> (not type="module"), so `import.meta` throws
// "Cannot use 'import.meta' outside a module" at runtime and the app renders a
// blank screen. The CJS build has no `import.meta`, so we resolve to it on web.
// Native is unaffected (it already resolves zustand's CJS via the
// `react-native` export condition).
const zustandDir = path.dirname(require.resolve('zustand/package.json'));
const defaultResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && (moduleName === 'zustand' || moduleName.startsWith('zustand/'))) {
    const sub = moduleName === 'zustand' ? 'index' : moduleName.slice('zustand/'.length);
    return { type: 'sourceFile', filePath: path.join(zustandDir, `${sub}.js`) };
  }
  return defaultResolveRequest
    ? defaultResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
