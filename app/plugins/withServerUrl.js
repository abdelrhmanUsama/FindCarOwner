const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

// Checks the server address (EXPO_PUBLIC_API_URL) when the app is built.
// Android blocks plain http:// in built apps, so it is allowed only for test
// builds that point at a computer on the local network.
module.exports = function withServerUrl(config) {
  const url = process.env.EXPO_PUBLIC_API_URL ?? '';
  if (process.env.EAS_BUILD_PROFILE === 'production' && !url.startsWith('https://')) {
    throw new Error('Set EXPO_PUBLIC_API_URL to your https:// server address in eas.json, under build.production.env.');
  }
  if (!url.startsWith('http://')) return config;
  return withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:usesCleartextTraffic'] = 'true';
    return mod;
  });
};
