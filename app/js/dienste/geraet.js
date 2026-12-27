// Welches Gerät das ist, soweit es der Browser verrät.

/** 'iPhone', 'iPad' oder 'Gerät'. Das iPad gibt sich als Mac aus, hat aber Berührpunkte. */
export function geraetName({ userAgent = '', maxTouchPoints = 0 } = globalThis.navigator ?? {}) {
  if (/iPhone|iPod/.test(userAgent)) return 'iPhone';
  return /iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1) ? 'iPad' : 'Gerät';
}
