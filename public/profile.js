export const usernameHint = 'Use 1–24 letters, numbers, spaces, or . _ -';

export function normalizeUsername(value) {
  if (typeof value !== 'string') return '';

  const name = value.trim().replace(/ +/g, ' ').normalize('NFC');
  const allowed = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]*$/u;
  return name.length <= 24 && allowed.test(name) ? name : '';
}

export function usernameKey(username) {
  return username.toLowerCase();
}
