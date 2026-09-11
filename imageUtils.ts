
import { supabase } from './supabaseClient';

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

/**
 * Redimensiona e comprime uma imagem em Base64 para fallback seguro
 */
export function compressImageToBase64(file: File, maxWidth: number = 1200, maxHeight: number = 1200, quality: number = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(event.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        try {
          const dataUrl = canvas.toDataURL('image/webp', quality);
          resolve(dataUrl);
        } catch {
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        }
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

  const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt || 'png'}`;
  const filePath = `uploads/${fileName}`;

  try {
    let retries = 0;
    const maxRetries = 1;

    while (retries <= maxRetries) {
      try {
        const { data, error } = await supabase.storage
          .from(bucket)
          .upload(filePath, file, {
            cacheControl: '3600',
            upsert: false
          });

        if (error) {
          if (bucket === 'monte-assets') {
            console.warn("Tentando fallback para bucket 'public'...");
            const { data: fallbackData, error: fallbackError } = await supabase.storage
              .from('public')
              .upload(filePath, file, { cacheControl: '3600', upsert: false });
            
            if (!fallbackError && fallbackData) {
              const { data: { publicUrl } } = supabase.storage.from('public').getPublicUrl(filePath);
              return publicUrl;
            }
          }
          throw error;
        }

        if (data) {
          const { data: { publicUrl } } = supabase.storage
            .from(bucket)
            .getPublicUrl(filePath);
          return publicUrl;
        }
        break;
      } catch (e: any) {
        if (retries >= maxRetries) throw e;
        retries++;
        await new Promise(r => setTimeout(r, 400));
      }
    }
  } catch (err: any) {
    console.warn("Storage na nuvem indisponível no momento. Aplicando compressão otimizada local:", err?.message || err);
    try {
      const base64Url = await compressImageToBase64(file);
      return base64Url;
    } catch (fallbackErr: any) {
      console.warn("Falha no fallback de imagem:", fallbackErr?.message || fallbackErr);
      throw new Error('Não foi possível processar a imagem selecionada.');
    }
  }

  return await compressImageToBase64(file);
}
