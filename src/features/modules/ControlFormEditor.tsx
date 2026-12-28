import { useState, type FormEvent } from 'react';
import { Field, Icon, Modal } from '../../components';
import { frequencies, moduleById } from '../../data';
import { canManage, uid } from '../../domain';
import { usePersistentSave } from '../../hooks/usePersistentSave';
import { useApp } from '../../store';
import type { ControlForm, ModuleId } from '../../types';
import { FormDefinitionEditor, validateFormDefinition } from './FormDefinitionEditor';
import { activeForms, activeModules, workspaceForms } from '../../modules/controlForms';

export function ControlFormEditor({ module, form, onClose }: { module: ModuleId; form?: ControlForm; onClose: () => void }) {
  const { data, user, toast } = useApp();
  const { save, submitting, saveError, reportError } = usePersistentSave();
  const [draft, setDraft] = useState<ControlForm>(form ?? {
    id: uid('form'), module, name: '', frequency: 'Única', defined: true,
    sections: [{ title: 'Verificaciones', fields: [{ id: uid('field'), label: '', type: 'check' }] }],
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canManage(user)) return;
    const error = validateFormDefinition(draft.sections);
    if (draft.name.trim().length < 2 || error) { reportError(error ?? 'Ingresá un nombre de al menos dos caracteres.'); return; }
    if (workspaceForms(data).some(item => item.module === module && item.id !== draft.id && !item.archivedAt && item.name.trim().toLowerCase() === draft.name.trim().toLowerCase())) {
      reportError('Ya existe un formulario con ese nombre en el módulo.'); return;
    }
    const next = { ...draft, name: draft.name.trim(), defined: true };
    if (await save(workspace => ({ ...workspace, forms: [...workspaceForms(workspace).filter(item => item.id !== next.id), next] }))) {
      toast('Formulario guardado.'); onClose();
    }
  }
  return <Modal title={form ? 'Editar formulario' : 'Agregar formulario'} subtitle="Cada formulario conserva sus propios campos y periodicidad habitual." onClose={onClose} wide>
    <form onSubmit={submit}><div className="modal-body">
      <Field label="Nombre del formulario" required><input required maxLength={100} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="Ej. Control semanal" /></Field>
      <Field label="Frecuencia habitual del formulario" hint="La fecha y repetición se configuran al programar."><select value={draft.frequency} onChange={e => setDraft({ ...draft, frequency: e.target.value as ControlForm['frequency'] })}>{frequencies.map(f => <option key={f}>{f}</option>)}</select></Field>
      <FormDefinitionEditor sections={draft.sections} catalog={activeForms(data).filter(item => item.id !== draft.id && activeModules(data).some(m => m.id === item.module)).map(item => ({ ...item, name: `${moduleById(item.module, data.modules).name} · ${item.name}` }))} onChange={sections => setDraft({ ...draft, sections })} />
      {saveError && <p className="form-error" role="alert">{saveError}</p>}
    </div><footer className="modal-footer"><button type="button" className="button secondary" onClick={onClose}>Cancelar</button><button className="button primary" disabled={submitting}><Icon name="Check" size={16} />Guardar formulario</button></footer></form>
  </Modal>;
}
