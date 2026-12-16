import { recordFormId } from '../../modules/controlForms';
import type { MaintenanceRecord, ModuleId } from '../../types';

interface DuplicateCandidate {
  module: ModuleId;
  formId?: string;
  date: string;
  taskId?: string;
  excludeRecordId?: string;
}

export function findPotentialDuplicates(records: MaintenanceRecord[], candidate: DuplicateCandidate) {
  return records.filter(record =>
    record.id !== candidate.excludeRecordId
    && record.status === 'active'
    && record.module === candidate.module
    && recordFormId(record) === (candidate.formId ?? `legacy-${candidate.module}`)
    && record.date === candidate.date
    && (!candidate.taskId || record.taskId === candidate.taskId),
  );
}
