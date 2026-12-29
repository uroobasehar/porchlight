import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { SUPABASE_KEY, SUPABASE_URL } from './env';
import { supabase } from './supabase';

/** Each function returns a message to show, or null if it worked. */
type Outcome = Promise<string | null>;

const OFFLINE = 'Can’t reach the server. Check your connection and try again.';

export async function signIn(email: string, password: string): Outcome {
  if (!supabase) return OFFLINE;
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (!error) return null;
  if (error.code === 'invalid_credentials') return 'That email and password don’t match. Check both, or create an account.';
  if (error.code === 'over_request_rate_limit') return 'Too many tries. Wait a few minutes.';
  return error.status ? error.message : OFFLINE;
}

/** Goes through the `signup` server function, so no confirmation email is needed. */
export async function createAccount(email: string, password: string): Outcome {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      return body?.error ?? 'Something went wrong. Try again in a minute.';
    }
  } catch {
    return OFFLINE;
  }
  return signIn(email, password);
}

export async function changePassword(password: string): Outcome {
  if (!supabase) return OFFLINE;
  const { error } = await supabase.auth.updateUser({ password });
  return error ? error.message : null;
}

export async function signInWithGoogle(): Outcome {
  if (!supabase) return OFFLINE;
  try {
    // Asks the server, so the button starts working the moment Google is switched on there.
    const settings = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    const { external } = (await settings.json()) as { external?: { google?: boolean } };
    if (!external?.google) return 'Google sign-in isn’t switched on yet. Use your email for now.';

    const redirectTo = Linking.createURL('auth');
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
    });
    if (error) return error.message;
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') return null; // They closed the page.
    const { queryParams } = Linking.parse(result.url);
    const code = queryParams?.code;
    if (typeof code !== 'string') {
      const why = queryParams?.error_description;
      return typeof why === 'string' ? why : 'Google didn’t finish signing you in. Try again.';
    }
    const { error: failed } = await supabase.auth.exchangeCodeForSession(code);
    return failed ? failed.message : null;
  } catch {
    return OFFLINE;
  }
}
