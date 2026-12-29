// Background tasks must be registered before any screen loads, because the phone can
// start the app in the background without showing it.
import './src/lib/location-task';
import 'expo-router/entry';
