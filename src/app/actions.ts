import type { MaintenanceRecord, ModuleId, Page, Task, TeamUser, Training } from '../types';

/** Comandos de interfaz disponibles para las pantallas y los diálogos. */
export interface AppActions {
  navigate: (page: Page, module?: ModuleId, view?: string) => void;
  newRecord: (module?: ModuleId, task?: Task) => void;
  viewRecord: (record: MaintenanceRecord) => void;
  editTask: (task?: Task) => void;
  viewTask: (task: Task, context?: { date?: string; month?: string }) => void;
  cancelTask: (task: Task, date: string) => void;
  editUser: (user?: TeamUser) => void;
  editTraining: (material?: Training) => void;
}

