export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const FILE_TRANSFORM_VERSION = 'file-v1';

/** Arbitrary documents stay opaque: no parser, execution or inline preview. */
export async function optimizeFile(bytes: Uint8Array): Promise<{ bytes: Uint8Array; mime: string; compression?: 'gzip' }> {
  if (!bytes.length || bytes.length > MAX_FILE_BYTES) throw new Error('INVALID_FILE_SIZE');
  const compressed = new Uint8Array(await new Response(new Blob([new Uint8Array(bytes)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  return compressed.length < bytes.length
    ? { bytes: compressed, mime: 'application/gzip', compression: 'gzip' }
    : { bytes, mime: 'application/octet-stream' };
}
