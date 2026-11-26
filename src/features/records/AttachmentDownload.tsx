import { useState } from 'react';
import { Icon } from '../../components';
import { supabase } from '../../infrastructure/supabase/client';
import type { Attachment } from '../../types';

import { attachmentDownloadBlob } from './domain/attachmentDownload';

export function AttachmentDownload({ attachment }: { attachment: Attachment }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function download() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      let blob = attachment.data;
      if (attachment.storagePath && supabase) {
        const result = await supabase.storage.from('cer-evidence').download(attachment.storagePath);
        if (result.error || !result.data) throw new Error('No se pudo descargar el archivo. Volvé a intentar.');
        blob = result.data;
      }
      const url = URL.createObjectURL(await attachmentDownloadBlob(blob, attachment.compression === 'gzip'));
      const link = document.createElement('a'); link.href = url;
      link.download = attachment.name.replace(/[\\/\u0000-\u001f\u007f]/g, '_');
      link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo descargar el archivo.'); }
    finally { setBusy(false); }
  }
  return <div className="attachment-download"><Icon name="FileText" size={22} /><span>{attachment.name}</span><button type="button" className="text-button" disabled={busy} onClick={() => void download()} aria-label={`Descargar ${attachment.name}`}><Icon name="Download" size={16} />{busy ? 'Descargando…' : 'Descargar'}</button>{error && <small className="form-error" role="alert">{error}</small>}</div>;
}
