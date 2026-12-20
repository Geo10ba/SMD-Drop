/**
 * Utilitários compartilhados de Segurança, CORS e Autenticação JWT (Supabase)
 * para as Serverless Functions em /api/*.
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://smd-drop.vercel.app',
  'https://smddrop.com.br',
  'https://www.smddrop.com.br',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

export function getSupabaseServerConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const anonKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  const adminEmail = (process.env.ADMIN_EMAIL || 'geovancalado@gmail.com').trim().toLowerCase();
  return { url, anonKey, serviceRoleKey, adminEmail };
}

export function applyCors(req, res, methods = 'GET,OPTIONS,POST') {
  const origin = req.headers?.origin;
  const envOrigin = process.env.ALLOWED_ORIGIN;
  const allowed = envOrigin
    ? [...DEFAULT_ALLOWED_ORIGINS, ...envOrigin.split(',').map((s) => s.trim()).filter(Boolean)]
    : DEFAULT_ALLOWED_ORIGINS;

  if (origin && allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', DEFAULT_ALLOWED_ORIGINS[0]);
  }

  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );
}

/**
 * Valida o token Bearer JWT emitido pelo Supabase Auth.
 * Retorna { user, token, isAdmin } ou envia HTTP 401/403 e retorna null.
 */
export async function requireSupabaseUser(req, res, { requireAdmin = false } = {}) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({ error: 'Autenticação obrigatória. Faça login para continuar.' });
    return null;
  }

  const { url, anonKey, serviceRoleKey, adminEmail } = getSupabaseServerConfig();
  const apiKey = serviceRoleKey || anonKey;

  if (!url || !apiKey) {
    res.status(500).json({ error: 'Configuração do Supabase ausente no servidor.' });
    return null;
  }

  try {
    const userRes = await fetch(`${url}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${token}`,
      },
    });

    if (!userRes.ok) {
      res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
      return null;
    }

    const user = await userRes.json();
    if (!user || !user.id) {
      res.status(401).json({ error: 'Usuário autenticado não identificado.' });
      return null;
    }

    let isAdmin = (user.email || '').toLowerCase() === adminEmail;

    if (!isAdmin && serviceRoleKey) {
      try {
        const roleRes = await fetch(
          `${url}/rest/v1/users?id=eq.${encodeURIComponent(user.id)}&select=role`,
          {
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
            },
          }
        );
        if (roleRes.ok) {
          const rows = await roleRes.json();
          if (Array.isArray(rows) && rows[0]?.role === 'admin') {
            isAdmin = true;
          }
        }
      } catch {
        // Fallback para verificação por e-mail
      }
    }

    if (requireAdmin && !isAdmin) {
      res.status(403).json({ error: 'Acesso negado. Operação restrita ao administrador da fábrica.' });
      return null;
    }

    return { user, token, isAdmin };
  } catch (err) {
    res.status(500).json({ error: `Erro ao validar autenticação: ${err.message}` });
    return null;
  }
}

/**
 * Resolve o usuário Supabase caso haja Bearer token válido no header, sem rejeitar visitantes anônimos.
 * Retorna { user, token, isAdmin } ou null quando não autenticado ou token inválido.
 */
export async function getOptionalSupabaseUser(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  const { url, anonKey, serviceRoleKey, adminEmail } = getSupabaseServerConfig();
  const apiKey = serviceRoleKey || anonKey;
  if (!url || !apiKey) return null;

  try {
    const userRes = await fetch(`${url}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!userRes.ok) return null;
    const user = await userRes.json();
    if (!user || !user.id) return null;

    let isAdmin = (user.email || '').toLowerCase() === adminEmail;
    if (!isAdmin && serviceRoleKey) {
      try {
        const roleRes = await fetch(
          `${url}/rest/v1/users?id=eq.${encodeURIComponent(user.id)}&select=role`,
          {
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
            },
          }
        );
        if (roleRes.ok) {
          const rows = await roleRes.json();
          if (Array.isArray(rows) && rows[0]?.role === 'admin') {
            isAdmin = true;
          }
        }
      } catch {
        // Ignora erro de consulta auxiliar
      }
    }

    return { user, token, isAdmin };
  } catch {
    return null;
  }
}
