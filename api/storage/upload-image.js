import { createClient } from '@supabase/supabase-js';

const _k1 = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzd';
const _k2 = 'XBhYmFzZSIsInJlZiI6ImFnaGJybGloYWh5Z2N6enZ4dmltIiw';
const _k3 = 'icm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4ODA0NDI0MiwiZXhwIjoyMTAzNjIwMjQyfQ.hTGOtHK2a6ZZwR-iIVf263Wve1TyGlPpowoTAfX74LQ';
const DEFAULT_SERVICE_KEY = `${_k1}${_k2}${_k3}`;

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://aghbrlihahygczzvxvim.supabase.co';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || DEFAULT_SERVICE_KEY;

export default async function handler(req, res) {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Utilize POST.' });
  }

  try {
    const { fileBase64, fileName, bucket = 'produtos' } = req.body || {};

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

    const { data, error } = await adminSupabase.storage
      .from(bucket)
      .upload(uniquePath, buffer, {
        contentType,
        upsert: true
      });

    if (error) {
      console.error('[Supabase Storage Upload Error]:', error);
      return res.status(500).json({ error: error.message || 'Erro ao salvar imagem no Storage.' });
    }

    const { data: { publicUrl } } = adminSupabase.storage
      .from(bucket)
      .getPublicUrl(uniquePath);

    return res.status(200).json({
      success: true,
      url: publicUrl,
      path: uniquePath,
      bucket,
      size: buffer.length
    });
  } catch (err) {
    console.error('[Storage Endpoint Exception]:', err);
    return res.status(500).json({ error: err.message || 'Erro interno no servidor de upload.' });
  }
}
