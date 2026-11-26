import { describe, expect, it } from 'vitest';
import { optimizeFile, MAX_FILE_BYTES } from '../../../../supabase/functions/_shared/fileOptimization';
import { attachmentDownloadBlob } from '../domain/attachmentDownload';

describe('archivos adjuntos', () => {
  it('comprime texto en el servidor y recupera exactamente el original al descargar', async () => {
    const original = new TextEncoder().encode('Informe de mantenimiento CER.\n'.repeat(1000));
    const result = await optimizeFile(original);
    expect(result.compression).toBe('gzip');
    expect(result.bytes.length).toBeLessThan(original.length);
    const download = await attachmentDownloadBlob(new Blob([new Uint8Array(result.bytes)]), true);
    expect(new Uint8Array(await download.arrayBuffer())).toEqual(original);
    expect(download.type).toBe('application/octet-stream');
  });
  it('conserva un archivo sin ahorro y rechaza archivos vacíos o excesivos', async () => {
    const original = new Uint8Array([1, 2, 3]);
    const result = await optimizeFile(original);
    expect(result.bytes).toEqual(original); expect(result.compression).toBeUndefined();
    expect(result.mime).toBe('application/octet-stream');
    for (const bytes of [new Uint8Array(), new Uint8Array(MAX_FILE_BYTES + 1)]) await expect(optimizeFile(bytes)).rejects.toThrow('INVALID_FILE_SIZE');
  });
  it('limita la expansión de descargas comprimidas y detecta datos dañados', async () => {
    const oversized = await new Response(new Blob([new Uint8Array(MAX_FILE_BYTES + 1)]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
    await expect(attachmentDownloadBlob(oversized, true)).rejects.toThrow('excede');
    await expect(attachmentDownloadBlob(new Blob(['contenido dañado']), true)).rejects.toThrow();
  });
});
