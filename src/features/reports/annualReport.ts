import { taskAssignees, taskFormId, workspaceForms } from '../../modules/controlForms';
import { activeModules, operationalTasks, isModuleActive } from '../../modules/controlForms';
import { addDays, addMonths, nextDate, nextTaskDate, parseDate, today, isCancelledDate, iso } from '../../domain';
import type { MaintenanceRecord, Task, TeamUser, Workspace } from '../../types';

export const reportMonths = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'] as const;

export type AnnualCellState = 'empty' | 'pending' | 'compliant' | 'alert';

export interface AnnualCell {
  planned: number;
  recorded: number;
  compliant: number;
  attention: number;
  overdue: number;
  state: AnnualCellState;
}

export interface AnnualRow {
  task: Task;
  form: string;
  responsibles: TeamUser[];
  months: AnnualCell[];
}

export interface AnnualGroup {
  id: Task['module'];
  name: string;
  rows: AnnualRow[];
}

export interface AnnualSummary {
  tasks: number;
  planned: number;
  recorded: number;
  attention: number;
  overdue: number;
  unlinkedRecords: number;
}

function previousDate(value: string, task: Task) {
  if (task.frequency === 'Diaria') return addDays(value, -1);
  if (task.frequency === 'Semanal') return addDays(value, -7);
  if (task.frequency === 'Quincenal') return addDays(value, -15);
  const monthsBack: Partial<Record<Task['frequency'], number>> = {
    Mensual: -1,
    Bimestral: -2,
    Trimestral: -3,
    Semestral: -6,
    Anual: -12,
  };
  if (!monthsBack[task.frequency]) return value;
  const previous = addMonths(value, monthsBack[task.frequency]!);
  if (!task.anchorDay) return previous;
  const date = parseDate(previous); date.setDate(Math.min(task.anchorDay, new Date(date.getFullYear(), date.getMonth()+1, 0).getDate())); return iso(date);
}

/**
 * La fecha de una tarea representa su próxima ejecución. Para el informe anual
 * proyectamos también hacia atrás, conservando el mismo ciclo, para reconstruir
 * el programa completo del año sin modificar la planificación guardada.
 */
export function annualOccurrences(task: Task, year: number) {
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  if (task.frequency === 'Única') return task.due >= start && task.due <= end && !isCancelledDate(task, task.due) ? [task.due] : [];

  let cursor = task.due;
  for (let i = 0; i < 800 && cursor > start; i += 1) {
    const previous = previousDate(cursor, task);
    if (previous === cursor) break;
    cursor = previous;
  }
  while (cursor < start) cursor = nextTaskDate(task, cursor);

  const dates: string[] = [];
  for (let i = 0; i < 800 && cursor <= end; i += 1) {
    if ((!task.startsOn || cursor >= task.startsOn) && !isCancelledDate(task, cursor)) dates.push(cursor);
    const next = nextTaskDate(task, cursor);
    if (next === cursor) break;
    cursor = next;
  }
  return [...new Set([...dates, ...(task.reopenedDates ?? []).filter(date => date >= start && date <= end && !isCancelledDate(task, date))])].sort();
}

function cellState(planned: number, recorded: number, attention: number, overdue: number): AnnualCellState {
  if (!planned && !recorded) return 'empty';
  if (attention > 0 || overdue > 0) return 'alert';
  if (recorded > 0) return 'compliant';
  return 'pending';
}

function recordsForTask(records: MaintenanceRecord[], taskId: string, year: number, month: number) {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  return records.filter(record => record.status === 'active' && record.taskId === taskId && (record.scheduledFor ?? record.date).startsWith(prefix));
}

export function buildAnnualReport(data: Workspace, tasks: Task[], year: number) {
  const currentDate = today();
  const activeTasks = operationalTasks(data,tasks).filter(task => task.active || task.cancelledFrom || task.cancellations?.length || data.records.some(record => record.taskId === task.id));
  const rows = activeTasks.map<AnnualRow>(task => {
    const occurrences = annualOccurrences(task, year);
    const months = reportMonths.map((_, month) => {
      const plannedDates = occurrences.filter(date => parseDate(date).getMonth() === month);
      const records = recordsForTask(data.records, task.id, year, month);
      const recorded = records.length;
      const attention = records.filter(record => record.result === 'attention').length;
      const compliant = recorded - attention;
      const elapsed = plannedDates.filter(date => date < currentDate).length;
      const overdue = Math.max(elapsed - recorded, 0);
      return {
        planned: plannedDates.length,
        recorded,
        compliant,
        attention,
        overdue,
        state: cellState(plannedDates.length, recorded, attention, overdue),
      };
    });
    return {
      task,
      form: workspaceForms(data).find(f => f.id === taskFormId(task))?.name ?? 'Control general',
      responsibles: data.users.filter(item => taskAssignees(task).includes(item.id)),
      months,
    };
  });

  const groups = activeModules(data).flatMap<AnnualGroup>(module => {
    const moduleRows = rows.filter(row => row.task.module === module.id);
    return moduleRows.length ? [{ id: module.id, name: module.name, rows: moduleRows }] : [];
  });
  const cells = rows.flatMap(row => row.months);
  const summary: AnnualSummary = {
    tasks: rows.length,
    planned: cells.reduce((total, cell) => total + cell.planned, 0),
    recorded: cells.reduce((total, cell) => total + cell.recorded, 0),
    attention: cells.reduce((total, cell) => total + cell.attention, 0),
    overdue: cells.reduce((total, cell) => total + cell.overdue, 0),
    unlinkedRecords: data.records.filter(record => isModuleActive(data,record.module) && record.status === 'active' && record.date.startsWith(String(year)) && !record.taskId).length,
  };

  return { groups, summary };
}

export function currentReportYear() {
  return parseDate(today()).getFullYear();
}

