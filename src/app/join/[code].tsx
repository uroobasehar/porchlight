import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { cleanCode } from '@/lib/links';
import { START, useStore } from '@/lib/store';

/** Opened by an invite link. Keeps the code until the person has finished signing up. */
export default function InviteLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const phase = useStore((s) => s.phase);
  const setPendingCode = useStore((s) => s.setPendingCode);
  useEffect(() => { setPendingCode(cleanCode(code)); }, [code, setPendingCode]);
  return phase === 'loading' ? null : <Redirect href={START[phase]} />;
}
