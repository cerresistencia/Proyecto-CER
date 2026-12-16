import { useState, type FormEvent } from 'react';
import { Field, Icon, Modal } from '../../components';
import { canManage } from '../../domain';
import { usePersistentSave } from '../../hooks/usePersistentSave';
import { workspaceForms, taskFormId } from '../../modules/controlForms';
import { useApp } from '../../store';

export function ArchiveDialog({ kind, id, name, onClose }: { kind: 'module' | 'form' | 'task'; id: string; name: string; onClose: () => void }) {
  const { user, toast } = useApp();
  const { save, submitting, saveError, reportError } = usePersistentSave();
  const [reason, setReason] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canManage(user)) return;
    if (reason.trim().length < 10) { reportError('Indicá un motivo de al menos 10 caracteres.'); return; }
    const archivedAt = new Date().toISOString(), archiveReason = reason.trim();
    if (await save(data => ({
      ...data,
      modules: kind === 'module' ? data.modules?.map(m => m.id === id ? { ...m, archivedAt, archiveReason } : m) : data.modules,
      forms: workspaceForms(data).map(f => kind === 'form' && f.id === id || kind === 'module' && f.module === id ? { ...f, archivedAt, archiveReason } : f),
      tasks: data.tasks.map(t => kind === 'task' && t.id === id || kind === 'form' && taskFormId(t) === id || kind === 'module' && t.module === id ? { ...t, active: false, archivedAt, archiveReason } : t),
    }))) { toast('Elemento archivado. El historial se conserva.'); onClose(); }
  }
  return <Modal title={`Eliminar ${kind === 'module' ? 'módulo' : kind === 'form' ? 'formulario' : 'programación'}`} subtitle={name} onClose={onClose}>
    <form onSubmit={submit}><div className="modal-body"><p>Se retirará del uso habitual. Los controles realizados y su auditoría se conservarán. Las programaciones asociadas dejarán de estar activas.</p>
      <Field label="Motivo" required><textarea required minLength={10} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></Field>
      {saveError && <p className="form-error" role="alert">{saveError}</p>}
    </div><footer className="modal-footer"><button type="button" className="button secondary" onClick={onClose}>Cancelar</button><button className="button danger" disabled={submitting}><Icon name="Trash2" size={16} />Confirmar eliminación</button></footer></form>
  </Modal>;
}
