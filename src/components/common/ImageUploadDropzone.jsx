import React, { useState, useRef } from 'react';
import { 
  UploadCloud, 
  Image as ImageIcon, 
  Trash2, 
  Check, 
  Star, 
  RefreshCw, 
  Sparkles, 
  Link as LinkIcon, 
  Plus, 
  AlertCircle 
} from 'lucide-react';
import { uploadProductImage } from '../../services/imageUploadService';

export const ImageUploadDropzone = ({
  images = [],
  onImagesChange,
  primaryImage = '',
  onPrimaryImageChange,
  maxImages = 8,
  label = 'Fotos do Produto'
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStats, setUploadStats] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isUrlMode, setIsUrlMode] = useState(false);
  const [manualUrl, setManualUrl] = useState('');
  const fileInputRef = useRef(null);

  const handleFiles = async (files) => {
    if (!files || files.length === 0) return;
    setErrorMessage('');
    setIsUploading(true);
    setUploadStats(null);

    const fileList = Array.from(files).slice(0, maxImages - images.length);
    const newUploadedUrls = [];
    let lastSavedPercent = null;

    for (const file of fileList) {
      if (!file.type.startsWith('image/')) {
        setErrorMessage('Por favor, selecione apenas arquivos de imagem válidos (JPG, PNG, WEBP, etc.).');
        continue;
      }

      const res = await uploadProductImage(file);
      if (res.success && res.url) {
        newUploadedUrls.push(res.url);
        lastSavedPercent = res.savedPercent;
      } else {
        setErrorMessage(res.error || 'Falha ao fazer upload da imagem.');
      }
    }

    if (newUploadedUrls.length > 0) {
      const updated = [...images, ...newUploadedUrls];
      onImagesChange(updated);
      if (!primaryImage && updated.length > 0 && onPrimaryImageChange) {
        onPrimaryImageChange(updated[0]);
      }
      setUploadStats({
        count: newUploadedUrls.length,
        savedPercent: lastSavedPercent
      });
      setTimeout(() => setUploadStats(null), 4000);
    }

    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer?.files) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleRemoveImage = (indexToRemove) => {
    const targetUrl = images[indexToRemove];
    const updated = images.filter((_, idx) => idx !== indexToRemove);
    onImagesChange(updated);

    if (primaryImage === targetUrl && onPrimaryImageChange) {
      onPrimaryImageChange(updated[0] || '');
    }
  };

  const handleSetPrimary = (url) => {
    if (onPrimaryImageChange) {
      onPrimaryImageChange(url);
    }
  };

  const handleAddManualUrl = () => {
    if (!manualUrl.trim()) return;
    const trimmed = manualUrl.trim();
    if (!trimmed.startsWith('http')) {
      setErrorMessage('A URL da imagem precisa começar com http:// ou https://');
      return;
    }
    const updated = [...images, trimmed];
    onImagesChange(updated);
    if (!primaryImage && onPrimaryImageChange) {
      onPrimaryImageChange(trimmed);
    }
    setManualUrl('');
    setErrorMessage('');
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-[var(--text-main)] flex items-center gap-1.5">
          <ImageIcon size={14} className="text-amber-500" />
          {label} ({images.length}/{maxImages})
        </label>

        <button
          type="button"
          onClick={() => setIsUrlMode(!isUrlMode)}
          className="text-[11px] text-amber-500 hover:underline flex items-center gap-1 font-semibold"
        >
          {isUrlMode ? <UploadCloud size={12} /> : <LinkIcon size={12} />}
          {isUrlMode ? 'Alternar para Envio de Arquivo' : 'Colar Link de Imagem'}
        </button>
      </div>

      {/* Manual URL Input Option */}
      {isUrlMode && (
        <div className="flex gap-2">
          <input
            type="url"
            value={manualUrl}
            onChange={(e) => setManualUrl(e.target.value)}
            placeholder="Cole o link da foto (ex: https://.../foto.jpg)"
            className="input-field text-xs flex-1"
          />
          <button
            type="button"
            onClick={handleAddManualUrl}
            className="btn-gold py-1.5 px-3 text-xs font-bold shrink-0"
          >
            Adicionar
          </button>
        </div>
      )}

      {/* Drag & Drop Upload Zone */}
      {!isUrlMode && images.length < maxImages && (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onClick={() => !isUploading && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-all ${
            isUploading 
              ? 'border-amber-500/60 bg-amber-500/5 cursor-wait' 
              : 'border-[var(--border-color)] hover:border-amber-500/80 bg-[var(--bg-surface-hover)]'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => handleFiles(e.target.files)}
            multiple
            accept="image/*"
            className="hidden"
            disabled={isUploading}
          />

          {isUploading ? (
            <div className="space-y-2">
              <RefreshCw size={28} className="animate-spin text-amber-500 mx-auto" />
              <p className="text-xs font-bold text-amber-500">
                Otimizando em WebP e salvando no Supabase Storage...
              </p>
              <span className="text-[10px] text-slate-400 block">
                Reduzindo tamanho da imagem para manter o banco de dados leve.
              </span>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto shadow-inner">
                <UploadCloud size={20} />
              </div>
              <p className="text-xs font-bold text-[var(--text-main)]">
                Clique para enviar ou arraste a foto aqui
              </p>
              <p className="text-[10px] text-[var(--text-muted)] flex items-center justify-center gap-1">
                <Sparkles size={11} className="text-emerald-500" />
                Conversão automática para <strong>WebP leve</strong> (~100 KB) com zero consumo do banco de dados!
              </p>
            </div>
          )}
        </div>
      )}

      {/* Success / Compression Stats Banner */}
      {uploadStats && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-xl p-2.5 flex items-center gap-2 animate-fade-in font-medium">
          <Check size={14} className="shrink-0" />
          <span>
            {uploadStats.count} foto(s) enviada(s) com sucesso para o Storage!
            {uploadStats.savedPercent ? ` Economia de ~${uploadStats.savedPercent}% de espaço.` : ''}
          </span>
        </div>
      )}

      {/* Error Message Banner */}
      {errorMessage && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs rounded-xl p-2.5 flex items-center gap-2 animate-fade-in">
          <AlertCircle size={14} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Uploaded Images Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 pt-1">
          {images.map((imgUrl, idx) => {
            const isPrimary = primaryImage ? primaryImage === imgUrl : idx === 0;

            return (
              <div
                key={idx}
                className={`relative group rounded-xl overflow-hidden border-2 transition-all bg-slate-900 aspect-square ${
                  isPrimary ? 'border-amber-500 shadow-md ring-2 ring-amber-500/20' : 'border-slate-800 hover:border-slate-600'
                }`}
              >
                <img
                  src={imgUrl}
                  alt={`Foto ${idx + 1}`}
                  className="w-full h-full object-cover"
                />

                {/* Primary Badge */}
                {isPrimary && (
                  <span className="absolute top-1 left-1 bg-amber-500 text-slate-950 font-black text-[9px] px-1.5 py-0.5 rounded shadow flex items-center gap-0.5">
                    <Star size={9} fill="currentColor" /> Capa
                  </span>
                )}

                {/* Hover Action Overlay */}
                <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-1">
                  {!isPrimary && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(imgUrl)}
                      className="bg-amber-500 text-slate-950 text-[10px] font-bold px-2 py-1 rounded shadow hover:brightness-110 flex items-center gap-1"
                      title="Definir como foto principal"
                    >
                      <Star size={10} /> Capa
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    className="bg-rose-500/90 text-white text-[10px] font-bold p-1 rounded shadow hover:bg-rose-600"
                    title="Excluir foto"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
