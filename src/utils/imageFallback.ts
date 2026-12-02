import type { SyntheticEvent } from 'react';

/**
 * Utilitário de sanitização e fallback de imagens.
 * Impede requisições a domínios desativados (ex: antigo Supabase Storage)
 * e strings Base64 corrompidas/truncadas, evitando erros ERR_NAME_NOT_RESOLVED.
 */

export const IMAGE_PLACEHOLDER_SVG =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 24 24" fill="none" stroke="%23555" stroke-width="1.5"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';

const DEAD_HOST_PATTERNS = ['ksabsgoaofxuqkdxnblp.supabase.co'];

export function isValidImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  // Bloqueia domínio legado desativado que causa ERR_NAME_NOT_RESOLVED
  const lower = trimmed.toLowerCase();
  if (DEAD_HOST_PATTERNS.some(host => lower.includes(host))) return false;

  // Data URL precisa ter cabeçalho completo + payload após vírgula
  if (lower.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    return commaIdx > 5 && trimmed.length > commaIdx + 16;
  }

  // Aceita apenas http(s):// ou caminhos relativos seguros iniciados com /
  if (lower.startsWith('https://') || lower.startsWith('http://') || trimmed.startsWith('/')) {
    return true;
  }

  return false;
}

export function sanitizeImageUrl(url?: string | null): string {
  return isValidImageUrl(url) ? String(url).trim() : '';
}

export function sanitizeImageList(images?: unknown): string[] {
  if (!Array.isArray(images)) return [];
  return images
    .filter((item): item is string => typeof item === 'string' && isValidImageUrl(item))
    .map(item => item.trim());
}

export function handleImageError(e: SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  if (img.dataset.fallbackApplied === '1') return;
  img.dataset.fallbackApplied = '1';
  img.src = IMAGE_PLACEHOLDER_SVG;
}
