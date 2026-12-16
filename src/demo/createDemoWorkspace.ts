import { addDays, today } from '../domain';
import { formFromModule } from '../modules/controlForms';
import { moduleById, modules } from '../modules/catalog';
import type { MaintenanceRecord, ModuleId, Task, Values, Workspace } from '../types';

export function createDemoWorkspace(): Workspace {
  const date = today();
  const all = modules.map(module => module.id);
  const users: Workspace['users'] = [
    { id: 'user-admin', name: 'Administración CER', email: 'administracion@example.com', role: 'Administrador', modules: all, active: true, initials: 'AC' },
    { id: 'user-tech', name: 'Enfermería', email: 'enfermeria@example.com', role: 'Enfermero', modules: all, active: true, initials: 'EN' },
    { id: 'user-super', name: 'Supervisión CER', email: 'supervision@example.com', role: 'Supervisor', modules: all, active: true, initials: 'SC' },
  ];
  const taskRows: [string, ModuleId, Task['frequency'], number][] = [
    ['Control diario de ósmosis', 'osmosis', 'Diaria', 0], ['Prueba del grupo electrógeno', 'generator', 'Mensual', 0], ['Rotación quincenal de bombas', 'loop', 'Quincenal', 2], ['Control del carro de paro', 'crash', 'Mensual', -2], ['Medición de puesta a tierra', 'electrical', 'Anual', -4], ['Servicio de fumigación', 'fumigation', 'Bimestral', 4], ['Revisión de sala de hemodiálisis', 'rooms', 'Mensual', 6], ['Service anual del generador', 'generator', 'Anual', 24], ['Cambio de microfiltros', 'osmosis', 'Mensual', 8], ['Medición de dureza y cloro', 'osmosis', 'Semanal', 3], ['Análisis bacteriológico', 'osmosis', 'Mensual', 12], ['Análisis fisicoquímico', 'osmosis', 'Semestral', 46], ['Control de matafuegos', 'general', 'Anual', 15], ['Revisión de iluminación', 'electrical', 'Única', 9], ['Limpieza de cisternas', 'general', 'Semestral', 18], ['Verificación de alarmas de agua', 'osmosis', 'Bimestral', 20],
  ];
  const tasks: Task[] = taskRows.map(([title, module, frequency, offset], index) => ({ id: `task-${index + 1}`, title, module, frequency, due: addDays(date, offset), assignedTo: 'user-tech', notes: '', active: true }));
  const records: MaintenanceRecord[] = [];
  for (let index = 1; index <= 18; index++) {
    const module = index % 6 === 0 ? 'generator' : index % 5 === 0 ? 'loop' : 'osmosis';
    const definition = moduleById(module);
    const values: Values = {};
    definition.sections.flatMap(section => section.fields).forEach(field => { values[field.id] = field.type === 'check' ? 'OK' : field.type === 'number' ? ({ rejection: '98', conductivity: '12', hours: '1248', voltage: '13', pressure: '60', frequency: '50', tension: '220', saltAdded: '5' }[field.id] ?? '0') : field.type === 'switch' ? (field.id.endsWith('1') ? 'ON' : 'OFF') : field.type === 'yesno' ? 'No aplica' : ''; });
    const attention = index === 4 || index === 11;
    if (attention) values.pressures = 'MAL';
    records.push({ id: `REG-${String(100 + index).padStart(4, '0')}`, module, date: addDays(date, -index), createdAt: `${addDays(date, -index)}T11:30:00.000Z`, userId: 'user-tech', result: attention ? 'attention' : 'ok', values, notes: attention ? 'Registro de ejemplo: se detectó una variación de presión. Requiere revisión del responsable.' : 'Control de ejemplo realizado según la planilla.', photos: [], status: 'active', revision: 1 });
  }
  return { version: 2, modules, forms: modules.map(formFromModule), users, tasks, records, auditEvents: [], training: [], settings: { organization: 'Centro de Enfermedades Renales', location: 'Sede principal', advanceDays: 7, emailAlerts: false, mobileAlerts: false } };
}

