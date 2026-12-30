import { useState } from 'react';
import { Badge, Empty, Icon, Modal, ModuleIcon } from '../../components';
import { moduleById } from '../../data';
import { canPlan, formatDate, taskStatus, visibleData, occurrences } from '../../domain';
import type { AppActions } from '../../app/actions';
import { useApp } from '../../store';
import { operationalTasks, taskAssignees, taskFormId, workspaceForms } from '../../modules/controlForms';
import { RecordsTable } from '../records/RecordsTable';
import { ArchiveDialog } from '../modules/ArchiveDialog';
import type { Task } from '../../types';

export function TaskDetail({ task, context, actions, onClose }: { task: Task; context?: { date?: string; month?: string }; actions: AppActions; onClose: () => void }) {
  const { data, user } = useApp();
  const [archiving, setArchiving] = useState(false);
  const records = data.records.filter(r => r.status !== 'voided' && r.taskId === task.id && (!context?.date || (r.scheduledFor ?? r.date) === context.date) && (!context?.month || (r.scheduledFor ?? r.date).startsWith(context.month))).sort((a,b) => b.createdAt.localeCompare(a.createdAt));
  const available = operationalTasks(data, [data.tasks.find(item => item.id === task.id) ?? task]).length > 0;
  const start = [...(task.reopenedDates ?? []), task.due].sort()[0];
  const dates = !available ? [] : context?.date ? occurrences(task, start, context.date).filter(d => d === context.date) : context?.month ? occurrences(task, `${context.month}-01`, `${context.month}-31`) : [...new Set([...(task.reopenedDates ?? []), ...(task.active ? [task.due] : [])])].sort();
  const form = workspaceForms(data).find(f => f.id === taskFormId(task));
  if (archiving) return <ArchiveDialog kind="task" id={task.id} name={task.title} onClose={onClose} />;
  return <Modal title={task.title} subtitle="Programación y controles realizados" onClose={onClose} wide>
    <div className="modal-body"><div className="detail-summary"><ModuleIcon module={task.module} /><Badge>{!available ? 'Archivado' : task.active ? taskStatus(task, data.settings.advanceDays) : 'Completado'}</Badge></div>
      <div className="detail-metadata two"><div><span>Módulo</span><strong>{moduleById(task.module, data.modules).name}</strong></div><div><span>Formulario</span><strong>{form?.name ?? 'Control general'}</strong></div>
      <div><span>Periodicidad</span><strong>{task.frequency}</strong></div><div><span>Responsables</span><strong>{taskAssignees(task).map(id => data.users.find(u => u.id === id)?.name ?? 'Sin asignar').join(', ')}</strong></div></div>
      {task.notes && <p className="task-instructions preserve-lines">{task.notes}</p>}
      <section className="detail-section"><h3>Controles realizados</h3><RecordsTable records={records} actions={actions} /></section>
      <section className="detail-section"><h3>Controles previstos</h3>{dates.length ? dates.map(date => <div className="scheduled-date-row" key={date}><strong>{formatDate(date)}</strong>{available && canPlan(user, task.module) && <button className="button secondary small" onClick={() => actions.cancelTask(task, date)}>Cancelar control</button>}</div>) : <p className="muted">No hay controles pendientes.</p>}</section>
    </div><footer className="modal-footer"><button className="button secondary" onClick={onClose}>Cerrar</button>
      {available && canPlan(user, task.module) && <><button className="button danger-ghost" onClick={() => setArchiving(true)}>Eliminar programación</button><button className="button secondary" onClick={() => actions.editTask(data.tasks.find(t => t.id === task.id) ?? task)}>Editar programación</button></>}
      {dates.length > 0 && (user.role !== 'Enfermero' || taskAssignees(task).includes(user.id)) && <button className="button primary" onClick={() => actions.newRecord(task.module, { ...task, due: dates[0], active: true })}>Realizar control</button>}
    </footer>
  </Modal>;
}

export function SearchModal({ actions, onClose }: { actions: AppActions; onClose: () => void }) {
  const { data, user } = useApp();
  const visible = visibleData(data, user);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const tasks = operationalTasks(visible).filter(t => t.title.toLowerCase().includes(q)).slice(0, 5);
  const records = visible.records.filter(r => r.status !== 'voided' && `${r.id} ${moduleById(r.module, data.modules).name}`.toLowerCase().includes(q)).slice(0, 5);
  return <Modal title="Buscar en CER" subtitle="Encontrá controles y registros." onClose={onClose}><div className="modal-body">
    <div className="search-field search-large"><Icon name="Search" /><input autoComplete="off" placeholder="Buscar control o registro…" aria-label="Búsqueda global" value={query} onChange={e => setQuery(e.target.value)} /></div>
    {!q ? <p className="search-prompt">Escribí un nombre o código.</p> : <>
      <section className="search-results"><h3>Programaciones</h3>{tasks.map(t => <button key={t.id} onClick={() => actions.viewTask(t)}><ModuleIcon module={t.module} small />{t.title}</button>)}</section>
      <section className="search-results"><h3>Registros</h3>{records.map(r => <button key={r.id} onClick={() => actions.viewRecord(r)}><ModuleIcon module={r.module} small />{r.id}</button>)}</section>
      {!tasks.length && !records.length && <p className="muted">Sin coincidencias.</p>}
    </>}
  </div></Modal>;
}
