import { useState, type FormEvent } from 'react';
import { Field, Icon, Modal } from '../../components';
import { createGeneralModule, workspaceModules } from '../../data';
import { canManage, uid } from '../../domain';
import { usePersistentSave } from '../../hooks/usePersistentSave';
import { useApp } from '../../store';
import type { Module } from '../../types';
import { auditEvent } from '../../workspace';


export function ModuleForm({ module, onClose, onSaved }: { module?: Module; onClose: () => void; onSaved?: (module: Module) => void }) {
  const { data, user, toast } = useApp();
  const { save, submitting, saveError } = usePersistentSave();
  const [draft, setDraft] = useState<Module>(module ?? createGeneralModule(uid('custom') as Module['id'], ''));
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); if (!canManage(user)) return;
    const normalized = { ...draft, name: draft.name.trim(), short: draft.name.trim(), description: draft.description.trim(), responsibleId: draft.responsibleId || undefined };
    if (normalized.name.length < 2) { setError('Ingresá un nombre de al menos dos caracteres.'); return; }
    normalized.defined = true;
    if (workspaceModules(data).some(item => item.id !== draft.id && item.name.trim().toLocaleLowerCase() === normalized.name.toLocaleLowerCase())) { setError('Ya existe un módulo con ese nombre.'); return; }
    if (!await save(workspace => ({ ...workspace, modules: [...(workspace.modules ?? []).filter(item => item.id !== normalized.id), normalized], auditEvents: [{ ...auditEvent(user.id, 'module.saved', normalized.id, `Guardó el módulo ${normalized.name}`), entityType: 'module' }, ...workspace.auditEvents] }))) return;
    toast('Módulo guardado.'); onSaved?.(normalized); onClose();
  }
  return <Modal title={module ? 'Editar módulo' : 'Agregar módulo'} subtitle="Los módulos agrupan formularios y controles." onClose={onClose}><form onSubmit={submit}><div className="modal-body">
    <Field label="Nombre del módulo" required><input required minLength={2} maxLength={100} value={draft.name} onChange={event => setDraft(current => ({ ...current, name: event.target.value }))} placeholder="Ej. Climatización" /></Field>
    <Field label="Descripción"><textarea maxLength={500} rows={2} value={draft.description} onChange={event => setDraft(current => ({ ...current, description: event.target.value }))} /></Field>
    {(error || saveError) && <p className="form-error" role="alert">{error || saveError}</p>}
  </div><footer className="modal-footer"><button type="button" className="button secondary" disabled={submitting} onClick={onClose}>Cancelar</button><button className="button primary" disabled={submitting}>{submitting ? 'Guardando…' : 'Guardar módulo'}<Icon name="Check" size={16} /></button></footer></form></Modal>;
}
