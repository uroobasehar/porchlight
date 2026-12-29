import * as Linking from 'expo-linking';
import { Platform, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { INVITE_URL } from './env';
import type { LatLng } from './geo';

/** Codes skip letters that look alike (I, L, O, 0, 1). */
export const cleanCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export const prettyCode = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`;

export const inviteLink = (code: string) =>
  INVITE_URL ? `${INVITE_URL}/join/${code}` : `porchlight://join/${code}`;

export const inviteText = (circle: string, code: string) =>
  `Join our circle "${circle}" on Porchlight.\n\nCode: ${prettyCode(code)}\n${inviteLink(code)}\n\n` +
  `We'll see each other's location while sharing is on. You can pause it whenever you like.`;

/** Returns 'copied' where there is no share menu to open. */
export async function shareInvite(circle: string, code: string): Promise<'shared' | 'copied'> {
  const message = inviteText(circle, code);
  if (Platform.OS === 'web') {
    await Clipboard.setStringAsync(message);
    return 'copied';
  }
  await Share.share({ message });
  return 'shared';
}

const dialable = (phone: string) => phone.replace(/[^\d+]/g, '');

export const call = (phone: string) => Linking.openURL(`tel:${dialable(phone)}`);
export const text = (phone: string) => Linking.openURL(`sms:${dialable(phone)}`);
export const whatsapp = (phone: string) => Linking.openURL(`https://wa.me/${phone.replace(/\D/g, '')}`);
export const openDialer = () => Linking.openURL('tel:');

export function directions(to: LatLng) {
  const dest = `${to.lat},${to.lng}`;
  return Linking.openURL(
    Platform.OS === 'ios'
      ? `https://maps.apple.com/?daddr=${dest}`
      : `https://www.google.com/maps/dir/?api=1&destination=${dest}`,
  );
}
