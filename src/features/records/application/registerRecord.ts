import { formModule, recordFormId, taskFormId, workspaceForms } from '../../../modules/controlForms';
import { moduleById } from '../../../data';
import { advanceTask, canCorrectRecord, isCancelledDate, uid } from '../../../domain';
import type { Attachment, MaintenanceRecord, ModuleId, Values, Workspace } from '../../../types';
import { auditEvent } from '../../../workspace';

export interface RecordDraft {
  executionId?: string;
  module: ModuleId;
  formId?: string;
  taskId?: string;
  scheduledFor?: string;
  date: string;
  userId: string;
  hasIssue: boolean;
  values: Values;
  notes: string;
  photos: Attachment[];
}

export function createMaintenanceRecord(
  draft: RecordDraft,
  sourceRecord?: MaintenanceRecord,
  now = new Date(),
  id = `CER-${now.getFullYear()}-${uid('').slice(1, 9).toUpperCase()}`,
): MaintenanceRecord {
  return {
    id,
    executionId: draft.executionId,
    module: draft.module,
    formId: draft.formId ?? sourceRecord?.formId,
    taskId: draft.taskId,
    scheduledFor: sourceRecord?.scheduledFor ?? draft.scheduledFor,
    date: draft.date,
    createdAt: now.toISOString(),
    userId: draft.userId,
    result: draft.hasIssue ? 'attention' : 'ok',
    values: draft.values,
    notes: draft.notes.trim(),
    photos: draft.photos,
    status: 'active',
    revision: sourceRecord ? sourceRecord.revision + 1 : 1,
    supersedesId: sourceRecord?.id,
  };
}

export function registerRecordInWorkspace(workspace: Workspace, record: MaintenanceRecord, sourceRecord?: MaintenanceRecord): Workspace {
  if (sourceRecord) {
    const current = workspace.records.find(item => item.id === sourceRecord.id);
    const actor = workspace.users.find(item => item.id === record.userId);
    if (!current || !actor || !canCorrectRecord(actor, current)) throw new Error('No tenés permiso para rectificar este registro vigente.');
    if (record.module !== current.module || recordFormId(record) !== recordFormId(current) || (record.taskId ?? null) !== (current.taskId ?? null) || record.date !== current.date || (record.scheduledFor ?? null) !== (current.scheduledFor ?? null)) throw new Error('La rectificación debe conservar el control y la instancia originales.');
  }
  if (!record.taskId && record.scheduledFor) throw new Error('Un control fuera de programación no puede tener una instancia programada.');
  const linked = workspace.tasks.find(item => item.id === record.taskId);
  const scheduledFor = sourceRecord ? sourceRecord.scheduledFor : record.taskId ? record.scheduledFor ?? linked?.due : undefined;
  if (!sourceRecord && record.taskId) {
    if (!linked || linked.module !== record.module || taskFormId(linked) !== recordFormId(record) || (!linked.active && !linked.reopenedDates?.includes(scheduledFor!)) || isCancelledDate(linked, scheduledFor!) || isCancelledDate(linked, record.date)) throw new Error('Ese control fue cancelado o su programación ya no está activa. Actualizá la planificación.');
    if (scheduledFor !== linked.due && !linked.reopenedDates?.includes(scheduledFor!)) throw new Error('La fecha prevista ya no está pendiente. Actualizá la planificación.');
  }
  return {
    ...workspace,
    records: [
      { ...record, formId: recordFormId(record), scheduledFor, formDefinition: sourceRecord?.formDefinition ?? (() => { const module = moduleById(record.module, workspace.modules); const form = workspaceForms(workspace).find(f => f.id === recordFormId(record)); return form ? formModule(module, form) : module; })() },
      ...workspace.records.map(item => item.id === sourceRecord?.id
        ? { ...item, status: 'superseded' as const, supersededById: record.id }
        : item),
    ],
    tasks: sourceRecord
      ? workspace.tasks
      : workspace.tasks.map(item => item.id !== record.taskId ? item : item.reopenedDates?.includes(scheduledFor!)
        ? { ...item, reopenedDates: item.reopenedDates.filter(date => date !== scheduledFor) }
        : advanceTask(item, record.date)),
    auditEvents: [
      auditEvent(
        record.userId,
        sourceRecord ? 'record.corrected' : 'record.created',
        record.id,
        sourceRecord ? `Rectificó el registro ${sourceRecord.id}` : 'Registró un nuevo control',
        sourceRecord?.id,
      ),
      ...workspace.auditEvents,
    ],
  };
}

