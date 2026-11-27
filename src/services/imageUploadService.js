/**
 * Serviço de Upload de Fotos de Produtos para o Supabase Storage
 * Comprime a imagem em WebP no cliente e envia para a nuvem.
 */

import { compressImageToWebp } from '../utils/imageCompressor';

export async function uploadProductImage(file, options = {}) {
  try {
    // 1. Comprimir imagem no cliente para WebP (~100KB)
    const compressed = await compressImageToWebp(file, options);

    // 2. Determinar endpoint (localhost ou produção)
    const endpoint = (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
      ? 'https://smd-drop.vercel.app/api/storage/upload-image'
      : '/api/storage/upload-image';

    // 3. Enviar para a API de armazenamento
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fileBase64: compressed.base64,
        fileName: compressed.fileName,
        bucket: options.bucket || 'produtos'
      })
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || !data?.success) {
      throw new Error(data?.error || `Erro HTTP ${res.status} ao fazer upload da imagem.`);
    }

    return {
      success: true,
      url: data.url,
      path: data.path,
      originalSize: compressed.originalSize,
      compressedSize: compressed.compressedSize,
      savedPercent: compressed.savedPercent
    };
  } catch (err) {
    console.error('[UploadProductImage Error]:', err);
    return {
      success: false,
      error: err.message || 'Erro inesperado ao enviar imagem.'
    };
  }
}
