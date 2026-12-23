import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'NEYBOR',
  slug: 'neybor',
  version: '1.0.0',
  scheme: 'neybor',
  orientation: 'default',
  userInterfaceStyle: 'light',
  ios: {
    bundleIdentifier: 'com.sammieweb.neybor',
    supportsTablet: true,
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        'Neybor uses your location to find nearby professionals and set service addresses.',
        "ITSAppUsesNonExemptEncryption": false
    },
  },
  android: {
    package: 'com.sammieweb.neybor',
    permissions: [
      'ACCESS_COARSE_LOCATION',
      'ACCESS_FINE_LOCATION',
      'POST_NOTIFICATIONS',
    ],
    googleServicesFile: './google-services.json',
  },
  plugins: [
    '@maplibre/maplibre-react-native',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Neybor uses your location to find nearby professionals and set service addresses.',
      },
    ],
    'expo-notifications',
  ],
  extra: {
    eas: {
      projectId: 'f6d903af-b60d-4dfa-9675-7f03a0ac63dd',
    },
  },
};

export default config;
