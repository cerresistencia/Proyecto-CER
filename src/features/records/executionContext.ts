import type { ModuleId, Task } from '../../types';
import { taskFormId } from '../../modules/controlForms';
export interface ControlExecution {
  id: string;
  module: ModuleId;
  formId: string;
  taskId: string | null;
  scheduledFor: string | null;
}
export function executionSelection(module: ModuleId, formId: string, task?: Task): Omit<ControlExecution, 'id'> {
  if (task && (task.module !== module || taskFormId(task) !== formId)) throw new Error('El formulario no corresponde al control seleccionado.');
  return { module, formId, taskId: task?.id ?? null, scheduledFor: task?.due ?? null };
}
