import { canModifyRecord, isCancelledDate } from '../../../domain';
import type { TeamUser, Workspace } from '../../../types';
import { auditEvent } from '../../../workspace';

export function voidRecordInWorkspace(workspace: Workspace, user: TeamUser, id: string, reason: string): Workspace {
  const record = workspace.records.find(item => item.id === id);
  if (!record || !canModifyRecord(user, record)) throw new Error('No tenés permiso para anular este registro vigente.');
  if (reason.trim().length < 10) throw new Error('Indicá un motivo de al menos 10 caracteres.');
  const date = record.scheduledFor ?? record.date;
  const covered = workspace.records.some(item => item.id !== id && item.status === 'active' && item.taskId === record.taskId && (item.scheduledFor ?? item.date) === date);
  return {
    ...workspace,
    records: workspace.records.map(item => item.id === id ? { ...item, status: 'voided', voidedAt: new Date().toISOString(), voidedBy: user.id, voidReason: reason.trim() } : item),
    tasks: workspace.tasks.map(task => task.id === record.taskId && !task.archivedAt && !covered && !isCancelledDate(task, date)
      ? { ...task, reopenedDates: [...new Set([...(task.reopenedDates ?? []), date])].sort() } : task),
    auditEvents: [auditEvent(user.id, 'record.voided', id, `Anuló el registro. Motivo: ${reason.trim()}`), ...workspace.auditEvents],
  };
}
