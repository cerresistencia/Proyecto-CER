import { useState, type FormEvent } from 'react';
import { Field, Icon, Modal } from '../../components';
import { canManage } from '../../domain';
import { usePersistentSave } from '../../hooks/usePersistentSave';
import { archiveDependencies, archiveInWorkspace } from './archive';
import { useApp } from '../../store';

export function ArchiveDialog({ kind, id, name, onClose }: { kind: 'module' | 'form' | 'task'; id: string; name: string; onClose: () => void }) {
  const { data, user, toast, storageError } = useApp();
  const { save, submitting, saveError, reportError } = usePersistentSave();
  const dependencies = archiveDependencies(data, kind, id);
  const [reason, setReason] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canManage(user)) return;
    if (reason.trim().length < 10) { reportError('Indicá un motivo de al menos 10 caracteres.'); return; }
    if (await save(data => archiveInWorkspace(data, kind, id, reason.trim()))) { toast('Elemento archivado. El historial se conserva.'); onClose(); }
  }
  return <Modal title={`Eliminar ${kind === 'module' ? 'módulo' : kind === 'form' ? 'formulario' : 'programación'}`} subtitle={name} onClose={onClose}>
    <form onSubmit={submit}><div className="modal-body"><p>Se retirará del uso habitual. Los controles realizados y su auditoría se conservarán. Las programaciones asociadas dejarán de estar activas.</p>
      <p className="muted" role="status">{kind === 'module' && `${dependencies.forms} formularios asociados. `}{dependencies.activeTasks} programaciones activas y {dependencies.archivedTasks} archivadas. {dependencies.historicalRecords} registros históricos. Estas referencias se conservarán y no bloquean el archivo.</p>
      <Field label="Motivo" required><textarea required minLength={10} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></Field>
      {saveError && <p className="form-error" role="alert">{storageError || saveError}</p>}
    </div><footer className="modal-footer"><button type="button" className="button secondary" onClick={onClose}>Cancelar</button><button className="button danger" disabled={submitting}><Icon name="Trash2" size={16} />Confirmar eliminación</button></footer></form>
  </Modal>;
}
