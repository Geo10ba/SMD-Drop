import { createClient } from '@supabase/supabase-js';
import { applyCors, getSupabaseServerConfig, requireSupabaseUser } from '../_lib/auth.js';

const ALLOWED_BUCKETS = new Set(['product-images', 'labels', 'vectors']);

export default async function handler(req, res) {
  applyCors(req, res, 'GET,OPTIONS,POST');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Utilize POST.' });
  }

  const auth = await requireSupabaseUser(req, res);
  if (!auth) return;

  const { url: SUPABASE_URL, serviceRoleKey: SERVICE_KEY } = getSupabaseServerConfig();
  if (!SUPABASE_URL || !SERVICE_KEY) {
    return res.status(500).json({ error: 'SUPABASE_SERVICE_ROLE_KEY não configurada no servidor.' });
  }

  try {
    const { fileBase64, fileName, bucket = 'product-images' } = req.body || {};
    const targetBucket = bucket === 'produtos' ? 'product-images' : bucket;

    if (!ALLOWED_BUCKETS.has(targetBucket)) {
      return res.status(400).json({ error: 'Bucket de armazenamento inválido.' });
    }

    if (!fileBase64) {
      return res.status(400).json({ error: 'Nenhum arquivo enviado (fileBase64 obrigatório).' });
    }

    // Extract raw base64 and mime type
    const mimeMatch = fileBase64.match(/^data:([^;]+);base64,/);
    const contentType = mimeMatch ? mimeMatch[1] : 'image/webp';
    const rawData = fileBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(rawData, 'base64');

    if (buffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Arquivo excede o limite máximo permitido de 5MB.' });
    }

    const cleanBaseName = (fileName || 'produto')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 30);

    const ext = contentType.includes('png') ? 'png' : (contentType.includes('jpeg') ? 'jpg' : 'webp');
    const uniquePath = `catalog/${Date.now()}-${cleanBaseName || 'item'}.${ext}`;

    const adminSupabase = createClient(SUPABASE_URL, SERVICE_KEY);

    const { error } = await adminSupabase.storage
      .from(targetBucket)
      .upload(uniquePath, buffer, {
        contentType,
        upsert: true
      });

    if (error) {
      console.error('[Supabase Storage Upload Error]:', error);
      return res.status(500).json({ error: error.message || 'Erro ao salvar imagem no Storage.' });
    }

    const { data: { publicUrl } } = adminSupabase.storage
      .from(targetBucket)
      .getPublicUrl(uniquePath);

    return res.status(200).json({
      success: true,
      url: publicUrl,
      path: uniquePath,
      bucket: targetBucket,
      size: buffer.length
    });
  } catch (err) {
    console.error('[Storage Endpoint Exception]:', err);
    return res.status(500).json({ error: err.message || 'Erro interno no servidor de upload.' });
  }
}
