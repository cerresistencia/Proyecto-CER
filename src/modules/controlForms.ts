import type { ControlForm, Module, ModuleId, Task, Workspace } from '../types';
import { workspaceModules } from './catalog';

export const defaultFormId = (module: ModuleId) => `legacy-${module}`;
export const formFromModule = (module: Module): ControlForm => ({
  id: defaultFormId(module.id), module: module.id, name: 'Control general',
  frequency: module.frequency, defined: module.defined, sections: module.sections,
});
export const workspaceForms = (data: Pick<Workspace, 'forms' | 'modules'>): ControlForm[] =>
  data.forms ?? workspaceModules(data).map(formFromModule);
export const activeForms = (data: Workspace, module?: ModuleId) =>
  workspaceForms(data).filter(form => isModuleActive(data, form.module) && !form.archivedAt && (!module || form.module === module));
export const taskFormId = (task: Task) => task.formId ?? defaultFormId(task.module);
export const taskAssignees = (task: Task) => task.assignedToIds ?? (task.assignedTo ? [task.assignedTo] : []);
export function formModule(module: Module, form: ControlForm): Module {
  return { ...module, formName: form.name, frequency: form.frequency, defined: form.defined, sections: form.sections };
}

export const activeModules = (data: Pick<Workspace, 'modules'>) => (data.modules ?? workspaceModules(data)).filter(module => !module.archived && !module.archivedAt);
export const isModuleActive = (data: Pick<Workspace, 'modules'>, id: ModuleId) => activeModules(data).some(module => module.id === id);
/** Read models for daily work. Historical data stays in the workspace. */
export function operationalTasks(data: Workspace, tasks: Task[] = data.tasks): Task[] {
  const forms = new Set(activeForms(data).map(form => form.id));
  return tasks.filter(task => !task.archivedAt && isModuleActive(data, task.module) && forms.has(taskFormId(task)));
}

export const recordFormId = (record: { formId?: string; module: ModuleId }) => record.formId ?? defaultFormId(record.module);
