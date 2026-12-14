const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Expo Router 57 uses query-string 7, which calls its CommonJS decoder directly.
// Give that import the patched ESM decoder through a callable adapter in app bundles.
config.resolver.resolveRequest = (context, name, platform) => {
  if (name === 'decode-uri-component' && /[\\/]query-string[\\/]index\.js$/.test(context.originModulePath)) {
    return { type: 'sourceFile', filePath: require.resolve('./src/utils/queryDecoder.cjs') };
  }
  return context.resolveRequest(context, name, platform);
};

module.exports = config;
