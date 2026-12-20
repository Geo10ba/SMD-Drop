import { createClient } from '@supabase/supabase-js';
import { applyCors, getSupabaseServerConfig, requireSupabaseUser } from '../_lib/auth.js';

const ALLOWED_BUCKETS = new Set(['product-images', 'labels', 'vectors']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * Inspects leading magic bytes/text signatures instead of trusting client MIME strings.
 * @param {Buffer} buffer
 * @param {string} targetBucket
 * @returns {{ contentType: string, ext: string } | null}
 */
export function detectSafeFileSignature(buffer, targetBucket) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { contentType: 'image/png', ext: 'png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { contentType: 'image/jpeg', ext: 'jpg' };
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { contentType: 'image/webp', ext: 'webp' };
  }

  if (targetBucket === 'labels' || targetBucket === 'vectors') {
    // PDF: %PDF-
    if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
      return { contentType: 'application/pdf', ext: 'pdf' };
    }
  }

  if (targetBucket === 'vectors') {
    // ZIP (CDR/DXF packs): PK\x03\x04
    if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
      return { contentType: 'application/zip', ext: 'zip' };
    }
    const headText = buffer.subarray(0, Math.min(buffer.length, 512)).toString('utf8').trimStart();
    if (/^(?:<\?xml[\s\S]*?)?<svg[\s>]/i.test(headText) && !/<script|on\w+\s*=/i.test(headText)) {
      return { contentType: 'image/svg+xml', ext: 'svg' };
    }
    if (headText.startsWith('%!PS-Adobe')) {
      return { contentType: 'application/postscript', ext: 'eps' };
    }
    if (/^0\s+SECTION\b/i.test(headText) || /^999\s+/i.test(headText)) {
      return { contentType: 'image/x-dxf', ext: 'dxf' };
    }
  }

  return null;
}

export default async function handler(req, res) {
  applyCors(req, res, 'GET,OPTIONS,POST');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method === 'GET') {
    const auth = await requireSupabaseUser(req, res, { requireApprovedReseller: true });
    if (!auth) return;

    const { url: SUPABASE_URL, serviceRoleKey: SERVICE_KEY } = getSupabaseServerConfig();
    if (!SUPABASE_URL || !SERVICE_KEY) {
      return res.status(500).json({ error: 'SUPABASE_SERVICE_ROLE_KEY não configurada no servidor.' });
    }

    let bucket = '';
    let objectPath = '';
    try {
      const parsed = new URL(req.url || '/', 'http://localhost');
      bucket = String(parsed.searchParams.get('bucket') || '').trim();
      objectPath = String(parsed.searchParams.get('path') || '').trim();
    } catch {
      return res.status(400).json({ error: 'Parâmetros inválidos.' });
    }

    if (bucket !== 'labels' && bucket !== 'vectors') {
      return res.status(400).json({ error: 'URL assinada permitida apenas para labels ou vectors.' });
    }

    if (!objectPath || objectPath.includes('..') || objectPath.startsWith('/')) {
      return res.status(400).json({ error: 'Caminho de arquivo inválido.' });
    }

    const isOwnerPath = objectPath.startsWith(`${auth.user.id}/`);
    if (!auth.isAdmin && !isOwnerPath) {
      return res.status(403).json({ error: 'Acesso negado ao documento de outro usuário.' });
    }

    const adminSupabase = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: signedData, error: signErr } = await adminSupabase.storage
      .from(bucket)
      .createSignedUrl(objectPath, 3600);

    if (signErr || !signedData?.signedUrl) {
      return res.status(500).json({ error: 'Não foi possível gerar URL assinada.' });
    }

    return res.status(200).json({
      success: true,
      url: signedData.signedUrl,
      path: objectPath,
      bucket,
      expiresIn: 3600
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Utilize GET ou POST.' });
  }

  const auth = await requireSupabaseUser(req, res, { requireApprovedReseller: true });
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

    if (targetBucket === 'product-images' && !auth.isAdmin) {
      return res.status(403).json({ error: 'Apenas administradores podem publicar imagens no catálogo.' });
    }

    if ((targetBucket === 'labels' || targetBucket === 'vectors') && !auth.isAdmin && auth.role !== 'reseller') {
      return res.status(403).json({ error: 'Papel de usuário sem permissão para envio de documentos.' });
    }

    if (!fileBase64 || typeof fileBase64 !== 'string') {
      return res.status(400).json({ error: 'Nenhum arquivo enviado (fileBase64 obrigatório).' });
    }

    const rawData = fileBase64.replace(/^data:[^;]+;base64,/, '').trim();
    const buffer = Buffer.from(rawData, 'base64');

    if (!buffer.length || buffer.length > MAX_UPLOAD_BYTES) {
      return res.status(400).json({ error: 'Arquivo inválido ou excede o limite máximo permitido de 5MB.' });
    }

    const detected = detectSafeFileSignature(buffer, targetBucket);
    if (!detected) {
      return res.status(400).json({ error: 'Tipo de arquivo não suportado ou assinatura binária inválida.' });
    }

    const cleanBaseName = (fileName || 'arquivo')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 30);

    const folderPrefix = targetBucket === 'product-images' ? 'catalog' : auth.user.id;
    const uniquePath = `${folderPrefix}/${Date.now()}-${cleanBaseName || 'item'}.${detected.ext}`;

    const adminSupabase = createClient(SUPABASE_URL, SERVICE_KEY);

    const { error } = await adminSupabase.storage
      .from(targetBucket)
      .upload(uniquePath, buffer, {
        contentType: detected.contentType,
        upsert: false
      });

    if (error) {
      console.error('[Supabase Storage Upload Error]:', error);
      return res.status(500).json({ error: error.message || 'Erro ao salvar arquivo no Storage.' });
    }

    let resolvedUrl = null;
    if (targetBucket === 'product-images') {
      const { data: { publicUrl } } = adminSupabase.storage
        .from(targetBucket)
        .getPublicUrl(uniquePath);
      resolvedUrl = publicUrl;
    } else {
      const { data: signedData, error: signErr } = await adminSupabase.storage
        .from(targetBucket)
        .createSignedUrl(uniquePath, 3600);
      if (signErr) {
        return res.status(500).json({ error: 'Arquivo salvo, mas falha ao gerar URL assinada.' });
      }
      resolvedUrl = signedData?.signedUrl || null;
    }

    return res.status(200).json({
      success: true,
      url: resolvedUrl,
      path: uniquePath,
      bucket: targetBucket,
      contentType: detected.contentType,
      size: buffer.length
    });
  } catch (err) {
    console.error('[Storage Endpoint Exception]:', err);
    return res.status(500).json({ error: err.message || 'Erro interno no servidor de upload.' });
  }
}
