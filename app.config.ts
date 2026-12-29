import type { ExpoConfig } from 'expo/config';

const name = 'Porchlight';
/** Change this to your own before the first store build. It can't be changed afterwards. */
const appId = process.env.APP_ID || 'com.uroobasehar.porchlight';
/** Optional https address for invite links. See "Invite links" in the README. */
const inviteHost = (process.env.EXPO_PUBLIC_INVITE_URL ?? '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');

const why = `${name} shows your location to the circles you join, even when the app is closed. You can pause it for any circle.`;

const config: ExpoConfig = {
  name,
  slug: 'porchlight',
  version: '1.0.0',
  scheme: 'porchlight',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: appId,
    supportsTablet: true,
    associatedDomains: inviteHost ? [`applinks:${inviteHost}`] : undefined,
    // Lets an SOS through Focus modes that allow time-sensitive alerts.
    entitlements: { 'com.apple.developer.usernotifications.time-sensitive': true },
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: appId,
    // Needed for push. Download it from Firebase, then set GOOGLE_SERVICES_JSON to its path.
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON || undefined,
    // Libraries ask for these by default. The app doesn't use them.
    blockedPermissions: [
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ],
    adaptiveIcon: {
      backgroundColor: '#1A2340',
      foregroundImage: './assets/android-icon-foreground.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    intentFilters: inviteHost
      ? [{ action: 'VIEW', autoVerify: true, data: [{ scheme: 'https', host: inviteHost, pathPrefix: '/join' }], category: ['BROWSABLE', 'DEFAULT'] }]
      : undefined,
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/favicon.png' },
  plugins: [
    'expo-router',
    'expo-font',
    ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 160, backgroundColor: '#EDF1F7', dark: { image: './assets/splash-icon.png', backgroundColor: '#111830' } }],
    ['expo-location', {
      locationWhenInUsePermission: why,
      locationAlwaysAndWhenInUsePermission: why,
      motionUsagePermission: false,
      isIosBackgroundLocationEnabled: true,
      isAndroidBackgroundLocationEnabled: true,
      isAndroidForegroundServiceEnabled: true,
    }],
    ['expo-notifications', { icon: './assets/notification-icon.png', color: '#1A2340' }],
    // Android's code shrinker removes a constructor that background tasks need, and the app then
    // crashes on launch. Leave it off unless you test a shrunk build on a real phone.
    ['expo-build-properties', { android: { enableMinifyInReleaseBuilds: false, enableShrinkResourcesInReleaseBuilds: false } }],
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_KEY || undefined }],
  ],
  experiments: { typedRoutes: true },
  extra: { googleMaps: !!process.env.GOOGLE_MAPS_ANDROID_KEY, eas: { projectId: process.env.EAS_PROJECT_ID || undefined } },
};

export default config;
