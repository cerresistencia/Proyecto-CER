import type { AuditAction, AuditEvent, MaintenanceRecord, Workspace } from './types';
import { safeHttpsUrl, uid } from './domain';
import { workspaceForms } from './modules/controlForms';

type LegacyWorkspace = Omit<Workspace, 'version' | 'auditEvents' | 'records'> & {
  version?: number;
  auditEvents?: AuditEvent[];
  records?: Array<Partial<MaintenanceRecord> & Pick<MaintenanceRecord, 'id' | 'module' | 'date' | 'createdAt' | 'userId' | 'result' | 'values' | 'notes' | 'photos'>>;
};

const normalizeRole = (role: string) => role === 'Administrador' ? 'Administrador' : ['Enfermería', 'Operador', 'Responsable técnico'].includes(role) ? 'Enfermero' : role;

export function normalizeWorkspace(value: unknown): Workspace | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const candidate = value as LegacyWorkspace;
  if (!Array.isArray(candidate.users) || !Array.isArray(candidate.tasks) || !Array.isArray(candidate.records) || !Array.isArray(candidate.training) || !candidate.settings) return undefined;
  if (candidate.modules !== undefined && (!Array.isArray(candidate.modules) || !candidate.modules.every(module => module && typeof module.id === 'string' && typeof module.name === 'string' && Array.isArray(module.sections) && module.sections.every(section => Array.isArray(section.fields))))) return undefined;
  if (!candidate.users.some(user => user && user.active && normalizeRole(user.role) === 'Administrador')) return undefined;
  if (!candidate.records.every(record => record && typeof record.id === 'string' && typeof record.createdAt === 'string' && record.values && typeof record.values === 'object' && Array.isArray(record.photos))) return undefined;
  if (!candidate.training.every(material => material && typeof material.id === 'string' && typeof material.url === 'string')) return undefined;
  return {
    ...candidate,
    version: 2,
    forms: workspaceForms(candidate),
    users: candidate.users.map(user => ({ ...user, role: normalizeRole(user.role) as Workspace['users'][number]['role'] })),
    records: candidate.records.map(record => ({
      ...record,
      status: record.status ?? 'active',
      revision: record.revision ?? 1,
    })) as MaintenanceRecord[],
    auditEvents: Array.isArray(candidate.auditEvents) ? candidate.auditEvents : [],
    training: candidate.training.map(material => ({ ...material, url: safeHttpsUrl(material.url) ?? '' })),
  };
}

export function auditEvent(actorId: string, action: AuditAction, entityId: string, summary: string, relatedEntityId?: string): AuditEvent {
  return {
    id: uid('audit'),
    occurredAt: new Date().toISOString(),
    actorId,
    action,
    entityType: 'maintenance-record',
    entityId,
    summary,
    relatedEntityId,
  };
}

export const isCurrentRecord = (record: MaintenanceRecord) => record.status === 'active';
