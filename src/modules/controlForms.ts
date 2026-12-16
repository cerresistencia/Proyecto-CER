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
  workspaceForms(data).filter(form => !form.archivedAt && (!module || form.module === module));
export const taskFormId = (task: Task) => task.formId ?? defaultFormId(task.module);
export const taskAssignees = (task: Task) => task.assignedToIds ?? (task.assignedTo ? [task.assignedTo] : []);
export function formModule(module: Module, form: ControlForm): Module {
  return { ...module, formName: form.name, frequency: form.frequency, defined: form.defined, sections: form.sections };
}

export const activeModules = (data: Workspace) => workspaceModules(data).filter(module => !module.archived && !module.archivedAt);

export const recordFormId = (record: { formId?: string; module: ModuleId }) => record.formId ?? defaultFormId(record.module);
