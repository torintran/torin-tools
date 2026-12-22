export function bytesToBase64(bytes: Uint8Array) {
  let text = '';
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(text);
}
export const base64ToBytes = (text: string) => Uint8Array.from(atob(text.replace(/\s+/g, '')), (char) => char.charCodeAt(0));
