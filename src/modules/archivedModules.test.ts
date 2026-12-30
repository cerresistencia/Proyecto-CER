import { describe, expect, it } from 'vitest';
import { createSeed } from '../data';
import { activeForms, activeModules, isModuleActive, operationalTasks } from './controlForms';
import { calendarControls } from '../features/planning/calendarEvents';
import { buildAnnualReport } from '../features/reports/annualReport';
import { visibleData } from '../domain';

describe('módulos archivados fuera del trabajo diario', () => {
  function workspace() {
    const data = createSeed();
    data.modules = data.modules!.map(m => m.id === 'generator' ? { ...m, archivedAt: '2026-12-30T10:00:00Z' } : m);
    const template = data.tasks[0];
    data.tasks = [
      { ...template, id: 'old-module-task', module: 'generator', formId: 'legacy-generator', due: '2026-12-01', active: true, reopenedDates: ['2026-12-02'] },
      { ...template, id: 'old-task', module: 'osmosis', formId: 'legacy-osmosis', due: '2026-12-01', active: true, archivedAt: '2026-12-01' },
      { ...template, id: 'live-task', module: 'osmosis', formId: 'legacy-osmosis', due: '2026-12-01', active: true },
    ];
    return data;
  }
  it('usa el estado guardado y no el nombre; admite ambos indicadores de archivo', () => {
    const data = workspace();
    data.modules = data.modules!.map(m => m.id === 'loop' ? { ...m, archived: true } : m.id === 'osmosis' ? { ...m, name: 'TEST_26_12' } : m);
    expect(activeModules(data).some(m => m.id === 'generator' || m.id === 'loop')).toBe(false);
    expect(isModuleActive(data, 'osmosis')).toBe(true);
    expect(activeForms(data).some(f => f.module === 'generator')).toBe(false);
  });
  it('un catálogo explícito vacío no recupera módulos estáticos de demostración', () => {
    expect(activeModules({ modules: [] })).toEqual([]);
  });
  it('excluye tareas archivadas y tareas de módulos archivados aun si siguen activas o reabiertas', () => {
    const data = workspace();expect(operationalTasks(data).map(t => t.id)).toEqual(['live-task']);
  });
  it('calendario y cronograma excluyen todas las operaciones del módulo archivado', () => {
    const data = workspace();
    expect(calendarControls(data, data.tasks, '2026-12-01', '2026-12-31').every(e => e.module !== 'generator' && e.task?.id !== 'old-task')).toBe(true);
    const report = buildAnnualReport(data, data.tasks, 2026);
    expect(report.groups.flatMap(g => g.rows).map(r => r.task.id)).toEqual(['live-task']);
  });
  it('mantiene registros y catálogo históricos luego de serializar y recargar', () => {
    const data = workspace(), before = structuredClone(data.records);
    const restored = JSON.parse(JSON.stringify(data));
    expect(activeModules(restored).some(m => m.id === 'generator')).toBe(false);
    expect(visibleData(restored, data.users[0]).records).toEqual(before);
    expect(restored.modules.find((m: { id: string }) => m.id === 'generator')).toBeDefined();
  });
});
