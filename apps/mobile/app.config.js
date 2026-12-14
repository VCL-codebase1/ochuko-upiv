const development = process.env.OCHUKO_LOCAL_HTTP === '1';

module.exports = {
  name: 'Ochuko',
  slug: 'ochuko-upiv',
  version: '0.1.0',
  platforms: ['ios', 'android'],
  ios: {
    bundleIdentifier: 'com.ochuko.upiv',
    infoPlist: development
      ? { NSAppTransportSecurity: { NSAllowsLocalNetworking: true } }
      : {},
  },
  android: { package: 'com.ochuko.upiv' },
  plugins: [
    'expo-secure-store',
    'expo-image',
    [
      'expo-build-properties',
      {
        android: {
          usesCleartextTraffic: development,
        },
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F6F8F7',
        image: './assets/splash/splash-opening.png',
        imageWidth: 200,
        resizeMode: 'contain',
      },
    ],
  ],
};
