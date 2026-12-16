import { describe, expect, it } from 'vitest';
import { executionSelection } from './executionContext';
import type { Task } from '../../types';
const task = { id: 'weekly', module: 'generator', formId: 'weekly-form', due: '2026-12-15' } as Task;
describe('selección previa del control', () => {
  it('fija la instancia y el formulario del pendiente seleccionado', () => {
    expect(executionSelection('generator', 'weekly-form', task)).toEqual({ module: 'generator', formId: 'weekly-form', taskId: 'weekly', scheduledFor: '2026-12-15' });
  });
  it('impide abrir un pendiente con un módulo o formulario ajenos', () => {
    expect(() => executionSelection('loop', 'weekly-form', task)).toThrow();
    expect(() => executionSelection('generator', 'daily-form', task)).toThrow();
  });
  it('un formulario sin programación no toma automáticamente una tarea', () => {
    expect(executionSelection('generator', 'weekly-form')).toEqual({ module: 'generator', formId: 'weekly-form', taskId: null, scheduledFor: null });
  });
});
