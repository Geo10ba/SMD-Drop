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
  return { url, anonKey, serviceRoleKey };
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

async function resolveDbUserRoleAndStatus({ url, apiKey, serviceRoleKey, token, userId }) {
  const restKey = serviceRoleKey || apiKey;
  const bearer = serviceRoleKey || token;
  let role = 'reseller';
  let status = 'pendente';

  if (!url || !restKey || !userId) {
    return { role, status, isAdmin: false, isApprovedReseller: false };
  }

  try {
    const roleRes = await fetch(
      `${url}/rest/v1/users?id=eq.${encodeURIComponent(userId)}&select=role,status&limit=1`,
      {
        headers: {
          apikey: restKey,
          Authorization: `Bearer ${bearer}`,
        },
      }
    );
    if (roleRes.ok) {
      const rows = await roleRes.json();
      if (Array.isArray(rows) && rows[0]) {
        role = rows[0].role === 'admin' ? 'admin' : 'reseller';
        status = String(rows[0].status || 'pendente').toLowerCase();
      }
    }
  } catch {
    // Falha fechada: nunca promove para admin ou aprovado por fallback
  }

  const isAdmin = role === 'admin';
  const isApprovedReseller = isAdmin || (role === 'reseller' && status === 'aprovado');
  return { role, status, isAdmin, isApprovedReseller };
}

/**
 * Valida o token Bearer JWT emitido pelo Supabase Auth e resolve papel/status reais no banco.
 * Retorna { user, token, role, status, isAdmin, isApprovedReseller } ou envia HTTP 401/403 e retorna null.
 */
export async function requireSupabaseUser(
  req,
  res,
  { requireAdmin = false, requireApprovedReseller = false } = {}
) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({ error: 'Autenticação obrigatória. Faça login para continuar.' });
    return null;
  }

  const { url, anonKey, serviceRoleKey } = getSupabaseServerConfig();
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

    const access = await resolveDbUserRoleAndStatus({
      url,
      apiKey,
      serviceRoleKey,
      token,
      userId: user.id,
    });

    if (requireAdmin && !access.isAdmin) {
      res.status(403).json({ error: 'Acesso negado. Operação restrita ao administrador da fábrica.' });
      return null;
    }

    if (requireApprovedReseller && !access.isApprovedReseller) {
      res.status(403).json({ error: 'Acesso restrito a revendedores aprovados ou administradores.' });
      return null;
    }

    return { user, token, ...access };
  } catch (err) {
    res.status(500).json({ error: `Erro ao validar autenticação: ${err.message}` });
    return null;
  }
}

/**
 * Resolve o usuário Supabase caso haja Bearer token válido no header, sem rejeitar visitantes anônimos.
 * Retorna { user, token, role, status, isAdmin, isApprovedReseller } ou null.
 */
export async function getOptionalSupabaseUser(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  const { url, anonKey, serviceRoleKey } = getSupabaseServerConfig();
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

    const access = await resolveDbUserRoleAndStatus({
      url,
      apiKey,
      serviceRoleKey,
      token,
      userId: user.id,
    });

    return { user, token, ...access };
  } catch {
    return null;
  }
}
