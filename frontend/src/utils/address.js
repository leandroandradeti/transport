const NON_NEIGHBORHOOD_SUFFIX = /^(?:sentido\b|descendo\b|marginal\b|ponto de ônibus\b|rua\b|r\.\s|avenida\b|av\.\s|estrada\b|rodovia\b|travessa\b|alameda\b)/i;

export function getNeighborhoodFromAddress(address) {
  if (!address) return '';

  const parts = String(address).split(/\s+[-–—]\s+/);
  if (parts.length < 2) return '';

  const suffix = parts.at(-1).trim();
  return suffix && !NON_NEIGHBORHOOD_SUFFIX.test(suffix) ? suffix : '';
}
