import { supabase } from './supabaseClient';

let storageBucketMissing = false;

/**
 * Converte links do Google Drive para links diretos de imagem
 */
export function formatImageUrl(url: string): string {
  if (!url) return '';

  // Tratar links do Google Drive
  if (url.includes('drive.google.com')) {
    const fileId = url.match(/\/d\/([^/]+)/)?.[1] || url.match(/id=([^&]+)/)?.[1];
    if (fileId) {
      return `https://lh3.googleusercontent.com/d/${fileId}`;
    }
  }

  return url;
}

function encodeCanvasCompact(canvas: HTMLCanvasElement, quality: number): string {
  try {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
  } catch {
    // Fallback to JPEG below
  }
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Redimensiona e comprime uma imagem em Base64 mantendo payload leve para API REST
 */
export function compressImageToBase64(
  file: File,
  maxWidth: number = 960,
  maxHeight: number = 960,
  quality: number = 0.68
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const renderAt = (targetMaxW: number, targetMaxH: number, q: number): string => {
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > targetMaxW) {
              height = Math.round((height * targetMaxW) / width);
              width = targetMaxW;
            }
          } else {
            if (height > targetMaxH) {
              width = Math.round((width * targetMaxH) / height);
              height = targetMaxH;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            return (event.target?.result as string) || '';
          }

          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return encodeCanvasCompact(canvas, q);
        };

        let dataUrl = renderAt(maxWidth, maxHeight, quality);
        // Se ainda estiver grande para JSON REST (>180KB), reduzir mais um degrau
        if (dataUrl.length > 180_000) {
          dataUrl = renderAt(720, 720, 0.55);
        }
        resolve(dataUrl);
      };
      img.onerror = () => {
        resolve(event.target?.result as string);
      };
      img.src = event.target?.result as string;
    };
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(file);
  });
}

/**
 * Faz upload de uma imagem para o Supabase Storage com fallback automático para Base64 otimizado
 */
export async function uploadImage(file: File, bucket: string = 'monte-assets'): Promise<string> {
  const fileExt = file.name.split('.').pop()?.toLowerCase();
  const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'ico', 'svg'];

  if (fileExt && !allowedExtensions.includes(fileExt)) {
    throw new Error('Formato de arquivo não suportado. Use JPG, PNG, WEBP, GIF, ICO ou SVG.');
  }

  if (storageBucketMissing) {
    return await compressImageToBase64(file);
  }

  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt || 'png'}`;
  const filePath = `uploads/${fileName}`;

  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      if (bucket === 'monte-assets') {
        const { data: fallbackData, error: fallbackError } = await supabase.storage
          .from('public')
          .upload(filePath, file, { cacheControl: '3600', upsert: false });

        if (!fallbackError && fallbackData) {
          const {
            data: { publicUrl },
          } = supabase.storage.from('public').getPublicUrl(filePath);
          return publicUrl;
        }

        const errText = `${error?.message || ''} ${fallbackError?.message || ''}`.toLowerCase();
        if (errText.includes('bucket not found') || errText.includes('nosuchbucket')) {
          storageBucketMissing = true;
        }
      }
      throw error;
    }

    if (data) {
      const {
        data: { publicUrl },
      } = supabase.storage.from(bucket).getPublicUrl(filePath);
      return publicUrl;
    }
  } catch {
    try {
      return await compressImageToBase64(file);
    } catch {
      throw new Error('Não foi possível processar a imagem selecionada.');
    }
  }

  return await compressImageToBase64(file);
}
