/**
 * Serviço de Upload de Fotos de Produtos para o Supabase Storage
 * Comprime a imagem em WebP no cliente e envia para a nuvem.
 */

import { compressImageToWebp } from '../utils/imageCompressor';
import { getAuthHeaders } from '../lib/supabase';

export async function uploadProductImage(file, options = {}) {
  try {
    // 1. Comprimir imagem no cliente para WebP (~100KB)
    const compressed = await compressImageToWebp(file, options);

    // 2. Enviar para a API de armazenamento autenticada
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch('/api/storage/upload-image', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        fileBase64: compressed.base64,
        fileName: compressed.fileName,
        bucket: options.bucket || 'product-images'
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
