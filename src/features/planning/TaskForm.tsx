import { useState, type FormEvent } from 'react';
import { Field, Icon, Modal } from '../../components';
import { frequencies } from '../../data';
import { canAdmin, canPlan, parseDate, today, uid } from '../../domain';
import { usePersistentSave } from '../../hooks/usePersistentSave';
import { activeForms, activeModules, taskAssignees, taskFormId } from '../../modules/controlForms';
import { useApp } from '../../store';
import type { ModuleId, Task } from '../../types';

export function TaskForm({ task, onClose }: { task?: Task; onClose: () => void }) {
  const { data, user, toast } = useApp();
  const { save, submitting, saveError, reportError } = usePersistentSave();
  const modules = activeModules(data);
  const first = task?.module ?? modules[0]?.id ?? 'generator';
  const [draft, setDraft] = useState<Task>(task ? { ...task, formId: taskFormId(task), assignedToIds: taskAssignees(task) } : {
    id: uid('task'), title: '', module: first, formId: activeForms(data, first)[0]?.id,
    assignedTo: '', assignedToIds: [], frequency: 'Mensual', due: today(), notes: '', active: canAdmin(user), awaitingAssignment: !canAdmin(user), scheduleBasis: 'planned',
  });
  const forms = activeForms(data, draft.module);
  const people = data.users.filter(person => person.active);
  function changeModule(module: ModuleId) {
    setDraft({ ...draft, module, formId: activeForms(data, module)[0]?.id });
  }
  function toggle(id: string) {
    const ids = draft.assignedToIds ?? [];
    setDraft({ ...draft, assignedToIds: ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id] });
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!modules.some(module => module.id === draft.module) || task?.archivedAt) { reportError('El módulo o la programación están archivados y no pueden utilizarse.'); return; }
    if (!canPlan(user, draft.module)) return;
    if (!draft.title.trim() || !forms.some(f => f.id === draft.formId)) { reportError('Elegí un formulario y un nombre para el control.'); return; }
    if (canAdmin(user) && (!draft.assignedToIds?.length || draft.assignedToIds.some(id => !people.some(p => p.id === id)))) { reportError('Elegí al menos un responsable activo.'); return; }
    if (task && (draft.module !== task.module || draft.formId !== taskFormId(task))) { reportError('El módulo y el formulario quedan definidos al crear la programación.'); return; }
    const normalized = { ...draft, assignedTo: draft.assignedToIds?.[0] ?? '', ...(canAdmin(user) && draft.awaitingAssignment ? { active: true, awaitingAssignment: false } : {}), title: draft.title.trim(), notes: draft.notes.trim(),
      startsOn: task?.startsOn ?? (!task ? draft.due : undefined),
      anchorDay: !task || draft.due !== task.due ? parseDate(draft.due).getDate() : task.anchorDay };
    if (await save(workspace => ({ ...workspace, tasks: task ? workspace.tasks.map(item => item.id === task.id ? normalized : item) : [...workspace.tasks, normalized] }))) {
      toast(task ? 'Programación actualizada.' : 'Control programado.'); onClose();
    }
  }
  if (task && (task.archivedAt || !modules.some(module => module.id === task.module))) return <Modal title="Programación archivada" onClose={onClose}><div className="modal-body"><p>Esta programación no está disponible para nuevas operaciones. Sus controles anteriores siguen en el historial.</p></div></Modal>;
  return <Modal title={task ? 'Editar programación' : 'Programar control'} subtitle="Elegí el módulo, formulario y responsables." onClose={onClose}>
    <form onSubmit={submit}><div className="modal-body">
      <Field label="Nombre del control" required><input required maxLength={120} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></Field>
      <Field label="Módulo" required><select disabled={Boolean(task)} value={draft.module} onChange={e => changeModule(e.target.value as ModuleId)}>{modules.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
      <Field label="Formulario" required><select required disabled={Boolean(task)} value={draft.formId ?? ''} onChange={e => setDraft({ ...draft, formId: e.target.value })}><option value="">Elegir formulario</option>{forms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field>
      {canAdmin(user) ? <fieldset className="form-builder-section"><legend>Responsables del control</legend><p className="muted">Cualquiera de las personas seleccionadas puede completar la misma instancia.</p>
        {people.map(person => <label className="checkbox-line" key={person.id}><input type="checkbox" checked={draft.assignedToIds?.includes(person.id) ?? false} onChange={() => toggle(person.id)} />{person.name} · {person.role}</label>)}
      </fieldset> : <p className="inline-notice">{task && taskAssignees(task).length ? 'Responsables asignados: ' + taskAssignees(task).map(id => data.users.find(p => p.id === id)?.name ?? 'Sin asignar').join(', ') : 'Quedará pendiente de asignación por el administrador.'}</p>}
      <div className="form-grid"><Field label="Periodicidad de programación" required><select value={draft.frequency} onChange={e => setDraft({ ...draft, frequency: e.target.value as Task['frequency'] })}>{frequencies.map(f => <option key={f}>{f}</option>)}</select></Field>
        <Field label="Próxima fecha" required><input type="date" required value={draft.due} onChange={e => setDraft({ ...draft, due: e.target.value })} /></Field></div>
      {draft.frequency !== 'Única' && <Field label="Regla de próxima fecha" required><select required value={draft.scheduleBasis ?? ''} onChange={e => setDraft({ ...draft, scheduleBasis: e.target.value as Task['scheduleBasis'] })}><option value="">Elegir regla</option><option value="planned">Desde la fecha prevista</option><option value="completion">Desde la fecha realizada</option></select></Field>}
      <Field label="Indicaciones"><textarea rows={3} value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} /></Field>
      {saveError && <p className="form-error" role="alert">{saveError}</p>}
    </div><footer className="modal-footer"><button type="button" className="button secondary" onClick={onClose}>Cancelar</button><button className="button primary" disabled={submitting}><Icon name="CalendarDays" size={16} />{submitting ? 'Guardando…' : 'Guardar programación'}</button></footer></form>
  </Modal>;
}
