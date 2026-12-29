import { describe, expect, it } from 'vitest';
import { createSeed, createGeneralModule } from '../../data';
import { formCopySources } from './formCopySources';
import { workspaceForms } from '../../modules/controlForms';
import { archiveDependencies } from './archive';
describe('clasificación y dependencias de formularios', () => {
  it('una categoría con formulario aporta solo el formulario como opción de copia', () => {
    const data = createSeed(), id = 'custom-00000000-0000-4000-8000-000000000029' as const;
    data.modules = [...data.modules!, createGeneralModule(id, '29_12_26')];
    data.forms = [...workspaceForms(data), { id: 'form-example', module: id, name: 'ejemplo', frequency: 'Única', defined: true, sections: [{ title: 'Propio', fields: [{ id: 'field-example', label: 'Campo real', type: 'text' }] }] }];
    const source = formCopySources(data).find(f => f.moduleId === id)!;
    expect(source).toMatchObject({ kind: 'form', formId: 'form-example', formName: 'ejemplo', moduleName: '29_12_26' });
    expect(source.formId).not.toBe(id);
    expect(source.sections[0].fields[0].id).toBe('field-example');
    expect(data.modules.find(m => m.id === id)?.name).toBe('29_12_26');
  });
  it('excluye módulos vacíos y formularios o módulos archivados', () => {
    const data = createSeed(), form = data.forms![0];
    data.forms = data.forms!.map(f => f.id === form.id ? { ...f, archivedAt: '2026-01-01' } : f);
    expect(formCopySources(data).some(s => s.formId === form.id)).toBe(false);
    const other = data.forms![1];data.modules = data.modules!.map(m => m.id === other.module ? { ...m, archivedAt: '2026-01-01' } : m);
    expect(formCopySources(data).some(s => s.moduleId === other.module)).toBe(false);
  });
  it('distingue programaciones archivadas de pendientes y conserva las referencias históricas', () => {
    const data = createSeed(), target = data.tasks[0];
    data.tasks = [{ ...target, active: false, archivedAt: '2026-01-01' }];
    const summary = archiveDependencies(data, 'module', target.module);
    expect(summary.activeTasks).toBe(0);expect(summary.archivedTasks).toBe(1);
    expect(summary.historicalRecords).toBe(data.records.filter(r => r.module === target.module).length);
  });
});
