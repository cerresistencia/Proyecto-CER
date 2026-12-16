import type { Frequency, Task, Workspace, TeamUser, ModuleId, Page, MaintenanceRecord } from './types';

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Cordoba', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const parseDate = (s: string) => new Date(`${s}T12:00:00`);
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addDays(s: string, amount: number) { const d = parseDate(s); d.setDate(d.getDate() + amount); return iso(d); }
export function addMonths(s: string, amount: number) { const d = parseDate(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + amount); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return iso(d); }
export function nextDate(s: string, frequency: Frequency) { const days: Partial<Record<Frequency, number>> = { Diaria: 1, Semanal: 7, Quincenal: 15 }; const months: Partial<Record<Frequency, number>> = { Mensual: 1, Bimestral: 2, Trimestral: 3, Semestral: 6, Anual: 12 }; return days[frequency] ? addDays(s, days[frequency]!) : months[frequency] ? addMonths(s, months[frequency]!) : s; }
export function advanceTask(task: Task, completedOn: string): Task { if (task.frequency === 'Única') return { ...task, active: false, lastCompleted: completedOn }; let due = nextTaskDate(task, task.scheduleBasis === 'completion' ? completedOn : task.due); while (due <= completedOn || task.cancellations?.some(item => item.date === due)) due = nextTaskDate(task, due); return { ...task, due, active: !task.cancelledFrom || due < task.cancelledFrom, lastCompleted: completedOn }; }
export function daysBetween(a: string, b: string) { return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000); }
export function taskStatus(task: Task, advance = 7) { const days = daysBetween(today(), task.due); return !task.active ? 'Completado' : days < 0 ? 'Vencido' : days === 0 ? 'Para hoy' : days <= advance ? 'Próximo' : 'Programado'; }
export function formatDate(value: string, opts?: Intl.DateTimeFormatOptions) { return parseDate(value).toLocaleDateString('es-AR', opts ?? { day: '2-digit', month: 'short', year: 'numeric' }); }
export const uid = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
export function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase(); }
export function safeHttpsUrl(value: string) { try { const url = new URL(value); return url.protocol === 'https:' ? url.toString() : undefined; } catch { return undefined; } }
export function allowed(user: TeamUser, module: ModuleId) { return user.active && (['Administrador', 'Supervisor'].includes(user.role) || user.modules.includes(module)); }
export const canAdmin = (user: TeamUser) => user.active && user.role === 'Administrador';
export const canManage = (user: TeamUser) => user.active && ['Administrador', 'Supervisor'].includes(user.role);
export const canModifyRecord = (user: TeamUser, record: MaintenanceRecord) => record.status === 'active' && allowed(user, record.module);
export const canCorrectRecord = (user: TeamUser, record: MaintenanceRecord) => canModifyRecord(user, record) && (canManage(user) || record.userId === user.id);
/** Reopened occurrences are independent of the next regular recurrence. */
export function pendingTaskInstances(tasks: Task[]): Task[] {
  return tasks.filter(task => !task.archivedAt).flatMap(task => [
    ...(task.reopenedDates ?? []).filter(date => !isCancelledDate(task, date)).map(due => ({ ...task, due, active: true })),
    ...(task.active && !task.reopenedDates?.includes(task.due) ? [task] : []),
  ]);
}
export const canPlan = (user: TeamUser, module?: ModuleId) => canManage(user) && (!module || allowed(user, module));
export function canAccessPage(user: TeamUser, page: Page) {
  if (page === 'public-training') return true;
  if (!user.active) return false;
  return page === 'users' ? canAdmin(user) : page !== 'settings' || canManage(user);
}
export function visibleData(data: Workspace, user: TeamUser) { return { ...data, tasks: data.tasks.filter(x => allowed(user, x.module) && (canManage(user) || (x.assignedToIds ?? [x.assignedTo]).includes(user.id))), records: data.records.filter(x => allowed(user, x.module)) }; }
export const monthTitle = (date: Date) => date.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
export function occurrences(task: Task, start: string, end: string): string[] { const dates = (task.reopenedDates ?? []).filter(date => date >= start && date <= end && !isCancelledDate(task, date)); let date = task.due; if (task.active) for (let i = 0; i < 2000 && date <= end; i++) { if (date >= start && !isCancelledDate(task, date)) dates.push(date); if (task.frequency === 'Única') break; date = nextTaskDate(task, date); } return [...new Set(dates)].sort(); }

export function isCancelledDate(task: Task, date: string) { return Boolean((task.cancelledFrom && date >= task.cancelledFrom) || task.cancellations?.some(item => item.date === date)); }
export function nextTaskDate(task: Task, date: string): string {
  const next = nextDate(date, task.frequency);
  if (!task.anchorDay || ['Diaria','Semanal','Quincenal','Única'].includes(task.frequency)) return next;
  const target = parseDate(next); const last = new Date(target.getFullYear(), target.getMonth()+1,0).getDate();
  target.setDate(Math.min(task.anchorDay, last)); return iso(target);
}
