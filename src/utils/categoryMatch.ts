// Helper to flexibly match category names and IDs regardless of accents, hyphens, plural/singular, or trailing spaces
export const isCategoryMatch = (productCategory?: string, categoryId?: string, categoryName?: string): boolean => {
  if (!productCategory) return false;

  if (categoryId && productCategory === categoryId) return true;
  if (categoryName && productCategory === categoryName) return true;

  const normalize = (s: string) =>
    s.toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');

  const pNorm = normalize(productCategory);
  if (!pNorm) return false;

  const idNorm = categoryId ? normalize(categoryId) : '';
  const nameNorm = categoryName ? normalize(categoryName) : '';

  if (idNorm && pNorm === idNorm) return true;
  if (nameNorm && pNorm === nameNorm) return true;

  const isFuzzyMatch = (a: string, b: string) => {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length >= 4 && b.length >= 4) {
      if (a.startsWith(b) || b.startsWith(a)) return true;
    }
    return false;
  };

  if (idNorm && isFuzzyMatch(pNorm, idNorm)) return true;
  if (nameNorm && isFuzzyMatch(pNorm, nameNorm)) return true;

  return false;
};
