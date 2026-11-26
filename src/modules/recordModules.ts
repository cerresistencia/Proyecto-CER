import type { Field, ModuleId } from '../types';

export interface RecordModuleMeta {
  form: string;
  title: string;
  cadence: string;
  guidance: string;
}

export const recordModuleMeta: Partial<Record<ModuleId, RecordModuleMeta>> = {
  generator: {
    form: 'F-GE-00',
    title: 'Mantenimiento preventivo del grupo electrógeno',
    cadence: 'Control mensual',
    guidance: 'Completar primero las verificaciones con el equipo parado y luego las mediciones tras más de 5 minutos de marcha.',
  },
  osmosis: {
    form: 'Control diario',
    title: 'Ósmosis inversa y mixer',
    cadence: 'Registro diario',
    guidance: 'Completá el control diario y, cuando corresponda al turno, los datos del mixer y las verificaciones periódicas.',
  },
  loop: {
    form: 'Rotación de bombas',
    title: 'Rotación de bombas del loop',
    cadence: 'Planilla quincenal',
    guidance: 'Registrar los ensayos de desinfección realizados y el estado final de cada bomba de planta baja, pretratamiento y loop.',
  },
};

export function controlOptions(field: Field, _moduleId: ModuleId) {
  if (field.type === 'check') return field.optional ? ['OK', 'MAL', 'No aplica'] : ['OK', 'MAL'];
  if (field.type === 'switch') return ['START', 'STOP'];
  return field.optional ? ['Sí', 'No', 'No aplica'] : ['Sí', 'No'];
}

export function evidenceCategories(moduleId: ModuleId) {
  if (moduleId === 'loop') return [
    { label: 'Bombas de planta baja', category: 'Bombas planta baja' },
    { label: 'Bombas del lazo', category: 'Bombas lazo' },
    { label: 'Otra evidencia', category: 'Otra evidencia' },
  ];
  if (moduleId === 'osmosis') return [{ label: 'Archivos del control de ósmosis', category: 'Control de ósmosis' }];
  return [{ label: 'Archivos de respaldo', category: 'Evidencia general' }];
}

