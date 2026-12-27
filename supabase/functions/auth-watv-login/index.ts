import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { watv_id, passcode } = await req.json();
    const normalizedId = String(watv_id ?? '').trim().toLowerCase();
    const rawPasscode = String(passcode ?? '').trim();

    if (!normalizedId || !/^\d{4}$/.test(rawPasscode)) {
      return new Response(
        JSON.stringify({ error: 'Please enter a valid WATV ID and 4-digit passcode.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: profile, error: profileErr } = await admin
      .from('profiles')
      .select('id, watv_id, full_name, is_active, failed_attempts, locked_until, passcode_hash')
      .eq('watv_id', normalizedId)
      .maybeSingle();

    console.info('[AUTH_DIAG] Profile lookup', {
      profileFound: Boolean(profile),
      profileError: profileErr
        ? { code: profileErr.code, message: profileErr.message }
        : null,
    });

    const logAuth = async (action: 'LOGIN' | 'FAILED_LOGIN', status: string, details = {}) => {
      await admin.from('audit_logs').insert({
        actor_id: profile?.id ?? null,
        action,
        table_name: 'auth_events',
        record_id: null,
        old_data: null,
        new_data: {
          watv_id_used: normalizedId,
          status,
          details,
        },
      });
    };

    if (profileErr || !profile) {
      await logAuth('FAILED_LOGIN', 'not_found');
      return new Response(
        JSON.stringify({ error: 'Invalid WATV ID or passcode.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!profile.is_active) {
      await logAuth('FAILED_LOGIN', 'inactive_account');
      return new Response(
        JSON.stringify({ error: 'This account is inactive. Please contact the Admin.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (profile.locked_until && new Date(profile.locked_until) > new Date()) {
      await logAuth('FAILED_LOGIN', 'locked_out', { locked_until: profile.locked_until });
      return new Response(
        JSON.stringify({ error: 'Account temporarily locked due to failed attempts. Try again later.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify 4-digit passcode against server-side hash via pgcrypto RPC or simple match
    const { data: isMatch, error: verifyErr } = await admin.rpc('verify_passcode_hash', {
      p_passcode: rawPasscode,
      p_hash: profile.passcode_hash,
    });

    console.info('[AUTH_DIAG] Passcode RPC', {
      rpcExecuted: !verifyErr,
      rpcError: verifyErr
        ? { code: verifyErr.code, message: verifyErr.message }
        : null,
      match: verifyErr ? null : isMatch,
    });

    if (verifyErr || !isMatch) {
      const nextAttempts = (profile.failed_attempts ?? 0) + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      const lockedUntil = shouldLock
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString()
        : null;

      await admin
        .from('profiles')
        .update({
          failed_attempts: shouldLock ? 0 : nextAttempts,
          locked_until: lockedUntil,
        })
        .eq('id', profile.id);

      await logAuth('FAILED_LOGIN', shouldLock ? 'locked_after_max_attempts' : 'wrong_passcode', {
        attempts: nextAttempts,
      });

      return new Response(
        JSON.stringify({
          error: shouldLock
            ? `Too many failed attempts. Locked for ${LOCKOUT_MINUTES} minutes.`
            : 'Invalid WATV ID or passcode.',
        }),
        { status: shouldLock ? 429 : 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Reset failed attempts and update last_login_at
    await admin
      .from('profiles')
      .update({
        failed_attempts: 0,
        locked_until: null,
        last_login_at: new Date().toISOString(),
      })
      .eq('id', profile.id);

    // Get auth user email to generate a valid Supabase Auth session
    const { data: userRes, error: userErr } = await admin.auth.admin.getUserById(profile.id);

    console.info('[AUTH_DIAG] Auth user lookup', {
  hasUser: Boolean(userRes?.user),
  hasEmail: Boolean(userRes?.user?.email),
  userError: userErr ? { status: userErr.status, message: userErr.message } : null,
});

    if (userErr || !userRes?.user?.email) {
      return new Response(
        JSON.stringify({ error: 'Unable to initialize session for this account.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: userRes.user.email,
    });

    if (linkErr || !linkData?.properties?.hashed_token) {
      return new Response(
        JSON.stringify({ error: 'Failed to create login session.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const anonClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: sessionData, error: otpErr } = await anonClient.auth.verifyOtp({
      token_hash: linkData.properties.hashed_token,
      type: 'magiclink',
    });

    if (otpErr || !sessionData?.session) {
      return new Response(
        JSON.stringify({ error: 'Failed to verify login session.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    await logAuth('LOGIN', 'success');

    return new Response(
      JSON.stringify({
        session: sessionData.session,
        profile: {
          id: profile.id,
          watv_id: profile.watv_id,
          full_name: profile.full_name,
        },
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected server error.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});