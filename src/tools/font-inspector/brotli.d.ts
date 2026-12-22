declare module 'brotli/decompress.js' {
  const decompress: (bytes: Uint8Array, outputSize?: number) => Uint8Array<ArrayBuffer>;
  export default decompress;
}
