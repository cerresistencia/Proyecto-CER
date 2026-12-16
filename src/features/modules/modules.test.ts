import { describe, it, expect } from 'vitest';
import { createSeed, createGeneralModule, workspaceModules } from '../../data';
import { canPlan, visibleData } from '../../domain';
import { normalizeWorkspace } from '../../workspace';
import { activeForms, taskAssignees, taskFormId, workspaceForms } from '../../modules/controlForms';
import { createMaintenanceRecord, registerRecordInWorkspace } from '../records/application/registerRecord';

const id = 'custom-00000000-0000-4000-8000-000000000004' as const;
describe('módulos y formularios', () => {
  it('conserva formularios y permisos al recargar', () => {
    const data = createSeed();
    data.modules = [...workspaceModules(data), createGeneralModule(id, 'Climatización')];
    data.users.find(u => u.role === 'Enfermero')!.modules.push(id);
    const restored = normalizeWorkspace(data)!;
    expect(workspaceModules(restored)).toHaveLength(9);
    expect(restored.users.find(u => u.role === 'Enfermero')?.modules).toContain(id);
  });
  it('permite formularios independientes y responsables compartidos', () => {
    const data = createSeed(), form = workspaceForms(data)[0];
    data.forms = [...workspaceForms(data), { ...form, id: 'weekly', name: 'Semanal', frequency: 'Semanal' }];
    expect(activeForms(data, form.module)).toHaveLength(2);
    const task = { ...data.tasks[0], formId: 'weekly', assignedToIds: data.users.slice(0, 2).map(u => u.id) };
    expect(taskFormId(task)).toBe('weekly'); expect(taskAssignees(task)).toHaveLength(2);
    expect(canPlan(data.users[1])).toBe(false);
    expect(visibleData({ ...data, tasks: [task] }, data.users[1]).tasks).toHaveLength(1);
  });
  it('conserva una copia de los campos al editar el formulario', () => {
    const data = createSeed(); data.records = [];
    const form = workspaceForms(data)[0];
    const record = createMaintenanceRecord({ module: form.module, formId: form.id, date: '2026-11-05', userId: data.users[0].id, hasIssue: false, values: {}, notes: '', photos: [] });
    const next = registerRecordInWorkspace(data, record);
    next.forms = workspaceForms(data).map(f => f.id === form.id ? { ...f, name: 'Nombre posterior' } : f);
    expect(next.records[0].formDefinition?.formName).toBe(form.name);
  });
});
