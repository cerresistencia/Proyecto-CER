import { useState } from 'react';
import { Empty, Modal } from '../../components';
import { allowed, formatDate, pendingTaskInstances } from '../../domain';
import { activeForms, activeModules, taskAssignees, taskFormId } from '../../modules/controlForms';
import { backendMessage } from '../../infrastructure/supabase/client';
import { useApp } from '../../store';
import type { ModuleId, Task } from '../../types';
import type { ControlExecution } from './executionContext';
import { beginControl } from '../../infrastructure/supabase/beginControl';

export function ControlSelection({ initialModule, onSelect, onClose }: { initialModule?: ModuleId; onSelect: (execution: ControlExecution, task?: Task) => void; onClose: () => void }) {
  const { data, user } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const modules = activeModules(data).filter(m => allowed(user, m.id) && (!initialModule || m.id === initialModule));
  async function open(module: ModuleId, formId: string, task?: Task) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      onSelect(await beginControl(module, formId, task), task);
    } catch (e) { setError(backendMessage(e)); setBusy(false); }
  }
  return <Modal title="Elegí el control" subtitle="Se abrirá directamente su formulario." onClose={onClose}>
    <div className="modal-body">{modules.map(module => {
      const forms = activeForms(data, module.id);
      const tasks = pendingTaskInstances(data.tasks).filter(t => t.module === module.id && !t.archivedAt && forms.some(f => f.id === taskFormId(t)) && (user.role !== 'Enfermero' || taskAssignees(t).includes(user.id)));
      return <section className="detail-section" key={module.id}><h3>{module.name}</h3>
        {tasks.length > 0 && <><h4>Controles programados</h4>{tasks.map(task => <button className="button secondary" style={{ width: '100%', marginBottom: 8 }} disabled={busy} key={`${task.id}-${task.due}`} onClick={() => void open(module.id, taskFormId(task), task)}>{task.title} · {formatDate(task.due)}</button>)}</>}
        <h4>Fuera de programación</h4>{forms.map(form => <button className="button secondary" style={{ width: '100%', marginBottom: 8 }} disabled={busy} key={form.id} onClick={() => void open(module.id, form.id)}>{form.name}</button>)}
      </section>;
    })}{!modules.length && <Empty title="No hay controles disponibles" description="Consultá tus permisos con Administración." />}{busy && <p role="status">Abriendo control…</p>}{error && <p className="form-error" role="alert">{error}</p>}</div>
  </Modal>;
}
