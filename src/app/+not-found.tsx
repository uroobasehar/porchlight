import { Redirect } from 'expo-router';
import { START, useStore } from '@/lib/store';

/** A link that leads nowhere opens the app's first page instead of an error. */
export default function NotFound() {
  const phase = useStore((s) => s.phase);
  return phase === 'loading' ? null : <Redirect href={START[phase]} />;
}
