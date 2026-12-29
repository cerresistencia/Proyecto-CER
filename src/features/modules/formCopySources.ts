import type { FormSection, ModuleId, Workspace } from '../../types';
import { activeForms, activeModules } from '../../modules/controlForms';
export interface FormCopySource {
  kind: 'form';
  formId: string;
  formName: string;
  moduleId: ModuleId;
  moduleName: string;
  sections: FormSection[];
}
export function formCopySources(data: Workspace, excludeId?: string): FormCopySource[] {
  const modules = new Map(activeModules(data).map(m => [m.id, m]));
  return activeForms(data).filter(f => f.id !== excludeId && modules.has(f.module)).map(f => ({
    kind: 'form', formId: f.id, formName: f.name, moduleId: f.module,
    moduleName: modules.get(f.module)!.name, sections: f.sections,
  }));
}
