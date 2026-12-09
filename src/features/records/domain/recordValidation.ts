import type { Attachment, Field, Module, Values } from '../../../types';

export const MAX_EVIDENCE_SIZE = 5 * 1024 * 1024;
export const MAX_EVIDENCE_COUNT = 6;

export function findMissingRequiredField(module: Module, values: Values): Field | undefined {
  return module.sections
    .flatMap(section => section.fields)
    .find(field => !field.optional && !values[field.id]?.trim());
}

export function validateIdentification(_equipmentId: string, date: string, maximumDate: string) {
  if (!date || date > maximumDate) return 'Seleccioná una fecha válida, hasta hoy.';
  return undefined;
}

export function validateClosure(hasIssue: boolean, notes: string) {
  if (hasIssue && !notes.trim()) return 'Describí la observación para que el responsable pueda revisarla.';
  return undefined;
}

export function selectValidEvidence(files: File[], existing: Attachment[]) {
  const accepted = files.filter(file =>
    file.size > 0 && file.size <= MAX_EVIDENCE_SIZE && file.name.length <= 200,
  );
  return {
    accepted,
    rejected: accepted.length !== files.length,
    exceedsLimit: accepted.length + existing.length > MAX_EVIDENCE_COUNT,
  };
}

