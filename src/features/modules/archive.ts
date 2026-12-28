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
