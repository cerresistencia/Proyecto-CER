export type ModuleId = `custom-${string}` | 'generator' | 'osmosis' | 'loop' | 'crash' | 'fumigation' | 'electrical' | 'rooms' | 'general';
export type Page = 'summary' | 'dashboard' | 'planning' | 'records' | 'training' | 'public-training' | 'reports' | 'users' | 'settings';
export type Frequency = 'Diaria' | 'Semanal' | 'Quincenal' | 'Mensual' | 'Bimestral' | 'Trimestral' | 'Semestral' | 'Anual' | 'Única';
export type Role = 'Administrador' | 'Supervisor' | 'Enfermero';
export type Result = 'ok' | 'attention';
export type RecordStatus = 'active' | 'superseded' | 'voided';
export type AuditAction = 'record.created' | 'record.corrected' | 'record.voided' | 'task.saved' | 'profile.saved' | 'training.saved' | 'settings.saved' | 'module.saved' | 'task.cancelled';
export type Values = Record<string, string>;
// Metadatos de infraestructura; ausentes en las copias locales anteriores.
export interface Workspace { serverRevision?: number; }
export interface MaintenanceRecord { duplicateApproved?: boolean; }
export interface MaintenanceRecord { executionId?: string; }
export interface MaintenanceRecord { formDefinition?: Module; }
export interface MaintenanceRecord { scheduledFor?: string; }
export interface Task { reopenedDates?: string[]; }
export interface Attachment { compression?: 'gzip'; }
export interface ScheduleCancellation { date: string; reason: string; cancelledAt: string; cancelledBy: string; }
export interface Task { startsOn?: string; anchorDay?: number; cancellations?: ScheduleCancellation[]; cancelledFrom?: string; cancellationReason?: string; cancelledAt?: string; cancelledBy?: string; scheduleBasis?: 'planned' | 'completion'; }
export interface Attachment { storagePath?: string; }
export interface Field { id: string; label: string; type: 'check' | 'number' | 'switch' | 'text' | 'yesno'; hint?: string; optional?: boolean; unit?: string; }
export interface FormSection { title: string; description?: string; fields: Field[]; }
export interface Module { responsibleId?: string; custom?: boolean; id: ModuleId; name: string; short: string; description: string; color: string; icon: string; frequency: Frequency; defined: boolean; sections: FormSection[]; }
export interface ControlForm { id: string; module: ModuleId; name: string; frequency: Frequency; defined: boolean; sections: FormSection[]; archivedAt?: string; archiveReason?: string; }
export interface Module { formName?: string; archivedAt?: string; archived?: boolean; archiveReason?: string; }
export interface Task { formId?: string; assignedToIds?: string[]; awaitingAssignment?: boolean; archivedAt?: string; archiveReason?: string; }
export interface MaintenanceRecord { formId?: string; }
export interface Workspace { forms?: ControlForm[]; }
export interface TeamUser { ownerProtected?: boolean; id: string; name: string; email: string; role: Role; modules: ModuleId[]; active: boolean; initials: string; }
export interface Task { id: string; title: string; module: ModuleId; assignedTo: string; frequency: Frequency; due: string; notes: string; active: boolean; lastCompleted?: string; }
export interface Attachment { id: string; name: string; type: string; data: Blob; category?: string; }
export interface MaintenanceRecord { id: string; module: ModuleId; taskId?: string; date: string; createdAt: string; userId: string; result: Result; values: Values; notes: string; photos: Attachment[]; status: RecordStatus; revision: number; supersedesId?: string; supersededById?: string; voidedAt?: string; voidedBy?: string; voidReason?: string; }
export interface AuditEvent { id: string; occurredAt: string; actorId: string; action: AuditAction; entityType: 'maintenance-record' | 'task' | 'profile' | 'training' | 'settings' | 'module'; entityId: string; summary: string; relatedEntityId?: string; }
export interface Training { id: string; title: string; description: string; category: string; submodule?: string; type: 'Video' | 'Documento' | 'Presentación'; url: string; published: boolean; date: string; }
export interface Settings { organization: string; location: string; advanceDays: number; emailAlerts: boolean; mobileAlerts: boolean; }
export interface Workspace { modules?: Module[]; version: 2; users: TeamUser[]; tasks: Task[]; records: MaintenanceRecord[]; auditEvents: AuditEvent[]; training: Training[]; settings: Settings; }
