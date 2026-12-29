// Creates an account from an email and a password, without sending an email.
//
// Supabase's own sign-up sends a confirmation email, and its built-in sender only delivers to the
// project's team. This keeps email accounts working until you connect a mail service. The address
// is marked as unverified. If its owner later signs in with Google, the database locks out whoever
// made this account (see owner_proved_email in the migration).
import { withSupabase } from 'npm:@supabase/server@^1';

const reply = (status: number, error?: string) => Response.json(error ? { error } : { ok: true }, { status });

export default {
  fetch: withSupabase({ auth: 'publishable' }, async (req, ctx) => {
    if (req.method !== 'POST') return reply(405, 'Use POST');
    const input = await req.json().catch(() => null);
    const email = String(input?.email ?? '').trim().toLowerCase();
    const password = String(input?.password ?? '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return reply(400, 'That email address doesn’t look right.');
    if (password.length < 8 || password.length > 72) return reply(400, 'Use a password of 8 to 72 characters.');

    const db = ctx.supabaseAdmin;
    const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
    const { data: allowed, error: limitError } = await db.rpc('allow_signup', { p_ip: ip });
    if (limitError) {
      console.error('allow_signup failed', limitError.message);
      return reply(500, 'Something went wrong. Try again in a minute.');
    }
    if (!allowed) return reply(429, 'Too many new accounts from here. Try again in an hour.');

    const { error } = await db.auth.admin.createUser({
      email, password, email_confirm: true, app_metadata: { email_unverified: true },
    });
    if (!error) return reply(200);
    if (error.code === 'email_exists') return reply(409, 'That email already has an account. Sign in instead.');
    if (error.code === 'weak_password') return reply(400, 'That password is too easy to guess. Try a longer one.');
    console.error('createUser failed', error.code, error.message);
    return reply(500, 'Something went wrong. Try again in a minute.');
  }),
};
