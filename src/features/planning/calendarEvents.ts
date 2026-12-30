import { moduleById } from '../../data';
import { operationalTasks, isModuleActive } from '../../modules/controlForms';
import { occurrences } from '../../domain';
import type { MaintenanceRecord, ModuleId, Task, Workspace } from '../../types';
export interface CalendarControl { key: string; date: string; title: string; module: ModuleId; task?: Task; record?: MaintenanceRecord; }
export function calendarControls(data: Workspace, tasks: Task[], start: string, end: string, includeCompleted = true, module = 'all', query = ''): CalendarControl[] {
  const current = data.records.filter(record => isModuleActive(data, record.module) && record.status === 'active' && record.date >= start && record.date <= end);
  const pending = operationalTasks(data,tasks).flatMap(task => occurrences(task,start,end).filter(date => !data.records.some(record => record.status === 'active' && record.taskId === task.id && (record.scheduledFor ?? record.date) === date)).map(date => ({ key: `${task.id}-${date}`, date, title: task.title, module: task.module, task })));
  const completed = !includeCompleted ? [] : current.filter(record => (module === 'all' || record.module === module)).map(record => {
    const task = data.tasks.find(item => item.id === record.taskId);
    return { key: record.id, date: record.date, title: task?.title ?? record.formDefinition?.name ?? moduleById(record.module,data.modules).name, module: record.module, task, record };
  }).filter(event => `${event.title} ${event.record.id}`.toLowerCase().includes(query.trim().toLowerCase()));
  return [...pending,...completed].sort((a,b)=>a.date.localeCompare(b.date));
}
