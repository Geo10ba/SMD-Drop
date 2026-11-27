/**
 * Utilitário de Compressão e Otimização de Imagens no Navegador
 * Converte qualquer imagem (PNG, JPG, HEIC, etc.) para WebP de alta qualidade
 * com resolução máxima de 1200px, reduzindo fotos de 8MB para ~80KB-120KB.
 */

export async function compressImageToWebp(file, options = {}) {
  const {
    maxWidth = 1200,
    maxHeight = 1200,
    quality = 0.82
  } = options;

  return new Promise((resolve, reject) => {
    if (!file || !(file instanceof Blob)) {
      return reject(new Error('Arquivo inválido para compressão.'));
    }

    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();

      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calcular proporção mantendo aspect ratio
        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return reject(new Error('Não foi possível inicializar canvas 2D.'));
        }

        // Fundo branco se for transparente (opcional) ou desenho direto
        ctx.drawImage(img, 0, 0, width, height);

        // Tenta exportar em WebP, com fallback para JPEG se não suportado
        let base64 = canvas.toDataURL('image/webp', quality);
        if (!base64.startsWith('data:image/webp')) {
          base64 = canvas.toDataURL('image/jpeg', quality);
        }

        // Calcular tamanho em bytes do base64
        const head = base64.indexOf(',') + 1;
        const approximateBytes = Math.round(((base64.length - head) * 3) / 4);

        resolve({
          base64,
          width,
          height,
          originalSize: file.size,
          compressedSize: approximateBytes,
          savedPercent: Math.max(0, Math.round(((file.size - approximateBytes) / file.size) * 100)),
          fileName: file.name ? file.name.replace(/\.[^/.]+$/, '.webp') : 'produto.webp'
        });
      };

      img.onerror = () => reject(new Error('Falha ao decodificar a imagem.'));
      img.src = e.target.result;
    };

    reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}
