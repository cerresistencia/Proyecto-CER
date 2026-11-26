import { describe, expect, it } from 'vitest';
import { createSeed } from '../../../data';
import { canModifyRecord, occurrences, pendingTaskInstances } from '../../../domain';
import { voidRecordInWorkspace } from './voidRecord';
import { createMaintenanceRecord, registerRecordInWorkspace } from './registerRecord';
import { workspaceCommands } from '../../../infrastructure/supabase/commands';
import { calendarControls } from '../../planning/calendarEvents';

describe('anulación de registros propios', () => {
  it('reabre una fecha sin alterar las siguientes y la vuelve a completar en una sola operación', () => {
    const workspace = createSeed(); const nurse = workspace.users.find(user => user.role === 'Enfermería')!;
    const task = { ...workspace.tasks[0], due: '2026-11-01', active: true, frequency: 'Mensual' as const, scheduleBasis: 'planned' as const };
    workspace.tasks = [task]; workspace.records = [];
    const record = createMaintenanceRecord({ module: task.module, equipmentId: task.equipmentId, taskId: task.id, date: '2026-11-03', userId: nurse.id, hasIssue: false, values: {}, notes: '', photos: [] });
    const saved = registerRecordInWorkspace(workspace, record);
    const reopened = voidRecordInWorkspace(saved, nurse, record.id, 'Error en los datos originales');
    expect(reopened.tasks[0].due).toBe('2026-12-01');
    expect(pendingTaskInstances(reopened.tasks).map(item => item.due)).toEqual(['2026-11-01', '2026-12-01']);
    expect(occurrences(reopened.tasks[0], '2026-11-01', '2026-12-31')).toEqual(['2026-11-01', '2026-12-01']);
    expect(calendarControls(reopened, reopened.tasks, '2026-11-01', '2026-11-30', false).map(event => event.date)).toEqual(['2026-11-01']);
    expect(workspaceCommands(saved, reopened).map(command => command.kind)).toEqual(['void']);
    const redo = createMaintenanceRecord({ ...record, date: '2026-11-10', scheduledFor: '2026-11-01', hasIssue: false }, undefined, new Date(), 'redo');
    const done = registerRecordInWorkspace(reopened, redo);
    expect(done.tasks[0].due).toBe('2026-12-01'); expect(done.tasks[0].reopenedDates).toEqual([]);
    expect(done.records.find(item => item.id === record.id)?.status).toBe('voided');
  });
  it('solo permite al administrador o a Enfermería actuar sobre sus registros vigentes', () => {
    const workspace = createSeed(); const nurse = workspace.users.find(user => user.role === 'Enfermería')!;
    const record = { ...workspace.records[0], userId: nurse.id, status: 'active' as const };
    expect(canModifyRecord(nurse, record)).toBe(true);
    for (const user of [{ ...nurse, id: 'another' }, { ...nurse, active: false }, { ...nurse, modules: [] }, { ...nurse, role: 'Operador' as const }]) expect(canModifyRecord(user, record)).toBe(false);
    expect(canModifyRecord(nurse, { ...record, status: 'voided' })).toBe(false);
  });
  it('otro registro vigente de la misma fecha prevista evita una reapertura duplicada', () => {
    const workspace = createSeed(); const nurse = workspace.users.find(user => user.role === 'Enfermería')!;
    const record = { ...workspace.records[0], id: 'own', status: 'active' as const, userId: nurse.id, taskId: workspace.tasks[0].id, scheduledFor: '2026-11-01' };
    workspace.records = [record, { ...record, id: 'duplicate' }];
    const saved = voidRecordInWorkspace(workspace, nurse, record.id, 'Duplicado por error de carga');
    expect(saved.tasks[0].reopenedDates).toBeUndefined();
  });
});
