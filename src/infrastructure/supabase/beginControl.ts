import { supabase } from './client';
import { executionSelection, type ControlExecution } from '../../features/records/executionContext';
import type { ModuleId, Task } from '../../types';
export async function beginControl(module: ModuleId, formId: string, task?: Task): Promise<ControlExecution> {
  const selection = executionSelection(module, formId, task);
  if (!supabase) return { ...selection, id: crypto.randomUUID() };
  const response = await supabase.rpc('cer_begin_control', { p_form_id: formId, p_task_id: selection.taskId, p_scheduled_for: selection.scheduledFor });
  if (response.error) throw response.error;
  return response.data as ControlExecution;
}
