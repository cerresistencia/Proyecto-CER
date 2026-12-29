import type { Workspace } from '../../types';
import { taskFormId, workspaceForms } from '../../modules/controlForms';
export function archiveInWorkspace(data: Workspace, kind: 'module' | 'form' | 'task', id: string, reason: string, at = new Date().toISOString()): Workspace {
  const archived = <T extends { archivedAt?: string }>(item: T): T & { archivedAt: string } => ({ ...item, archivedAt: item.archivedAt ?? at, ...(!item.archivedAt ? { archiveReason: reason } : {}) });
  return {
    ...data,
    modules: kind === 'module' ? data.modules?.map(m => m.id === id ? archived(m) : m) : data.modules,
    forms: workspaceForms(data).map(f => kind === 'form' && f.id === id || kind === 'module' && f.module === id ? archived(f) : f),
    tasks: data.tasks.map(t => kind === 'task' && t.id === id || kind === 'form' && taskFormId(t) === id || kind === 'module' && t.module === id ? { ...archived(t), active: false } : t),
  };
}

export function archiveDependencies(data: Workspace, kind: 'module' | 'form' | 'task', id: string) {
  const tasks = data.tasks.filter(t => kind === 'module' ? t.module === id : kind === 'form' ? taskFormId(t) === id : t.id === id);
  const records = data.records.filter(r => kind === 'module' ? r.module === id : kind === 'form' ? (r.formId ?? `legacy-${r.module}`) === id : r.taskId === id);
  return {
    forms: kind === 'module' ? workspaceForms(data).filter(f => f.module === id).length : 0,
    activeTasks: tasks.filter(t => !t.archivedAt && (t.active || t.reopenedDates?.length)).length,
    archivedTasks: tasks.filter(t => Boolean(t.archivedAt)).length,
    historicalRecords: records.length,
  };
}
