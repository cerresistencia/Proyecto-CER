export async function attachmentDownloadBlob(blob: Blob, compressed: boolean): Promise<Blob> {
  if (!compressed) return new Blob([blob], { type: 'application/octet-stream' });
  const reader = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 5 * 1024 * 1024) { await reader.cancel(); throw new Error('El archivo excede el tamaño permitido.'); }
      chunks.push(new Uint8Array(value));
    }
  } finally { reader.releaseLock(); }
  return new Blob(chunks, { type: 'application/octet-stream' });
}
