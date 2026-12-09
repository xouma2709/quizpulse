import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

function normalizeSupabaseUrl(raw?: string): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    // Si l'utilisateur a copié l'URL du dashboard (https://supabase.com/dashboard/project/<ref>)
    if (parsed.hostname === 'supabase.com' || parsed.hostname === 'app.supabase.com') {
      const m = parsed.pathname.match(/\/project\/([a-z0-9]+)/i);
      if (m?.[1]) return `https://${m[1]}.supabase.co`;
    }
    // Supprime tout chemin parasite comme /rest/v1 ou un slash final
    return parsed.origin;
  } catch {
    return trimmed;
  }
}

function getSupabaseEnv() {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
  )?.trim();
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getSupabaseEnv();
  return Boolean(
    url &&
      key &&
      url.startsWith('http') &&
      !url.includes('votre-projet') &&
      !key.includes('votre-cle')
  );
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    const { url, key } = getSupabaseEnv();
    cachedClient = createClient(url!, key!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return cachedClient;
}

/**
 * Garantit qu'une session authentifiée Supabase (anonyme ou compte lié) est active
 * avant d'appeler une RPC multijoueur (create_private_room, join_room_by_code, etc.).
 */
export async function ensureSupabaseSession(
  sb: SupabaseClient,
  fallbackUsername?: string
): Promise<string> {
  const { data: sessionData, error: sessionErr } = await sb.auth.getSession();
  if (sessionErr) {
    throw new Error(`Erreur session Supabase : ${sessionErr.message}`);
  }
  if (sessionData.session?.user?.id) {
    return sessionData.session.user.id;
  }

  const { data: anonData, error: anonErr } = await sb.auth.signInAnonymously({
    options: fallbackUsername ? { data: { username: fallbackUsername } } : undefined,
  });
  if (anonErr || !anonData.user?.id) {
    const rawMsg = anonErr?.message || 'Session anonyme impossible';
    if (rawMsg.toLowerCase().includes('anonymous')) {
      throw new Error(
        'Connexions anonymes désactivées dans Supabase : activez "Allow anonymous sign-ins" dans Authentication → Sign In / Providers.'
      );
    }
    throw new Error(`Authentification Supabase impossible : ${rawMsg}`);
  }
  return anonData.user.id;
}
