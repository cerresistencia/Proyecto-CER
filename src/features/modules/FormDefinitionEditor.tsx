import { Field as InputField, Icon } from '../../components';
import { uid } from '../../domain';
import type { Field, FormSection } from '../../types';
import type { FormCopySource } from './formCopySources';

export function validateFormDefinition(sections: FormSection[]): string | undefined {
  if (!sections.length || sections.length > 12) return 'El formulario debe tener entre 1 y 12 secciones.';
  const fields = sections.flatMap(section => section.fields);
  if (fields.length > 100) return 'El formulario admite hasta 100 campos.';
  if (sections.some(section => !section.title.trim() || !section.fields.length)) return 'Cada sección necesita un título y al menos un campo.';
  if (fields.some(field => !field.label.trim())) return 'Completá el nombre de cada campo del formulario.';
  if (new Set(fields.map(field => field.id)).size !== fields.length) return 'Los identificadores de los campos deben ser únicos.';
  return undefined;
}

export function FormDefinitionEditor({ sections, sources, onChange }: { sections: FormSection[]; sources: FormCopySource[]; onChange: (sections: FormSection[]) => void }) {
  const updateSection = (index: number, patch: Partial<FormSection>) => onChange(sections.map((section, i) => i === index ? { ...section, ...patch } : section));
  function updateField(sectionIndex: number, fieldIndex: number, patch: Partial<Field>) {
    updateSection(sectionIndex, { fields: sections[sectionIndex].fields.map((field, i) => i === fieldIndex ? { ...field, ...patch } : field) });
  }
  return <section className="form-builder" aria-label="Configuración del formulario">
    <h3>Campos del formulario</h3>
    <InputField label="Copiar campos de otro formulario" hint="Solo copia los campos del formulario elegido. No cambia su módulo, nombre ni frecuencia. Los registros anteriores se conservan."><select value="" onChange={event => { const template = sources.find(form => form.formId === event.target.value); if (template) onChange(structuredClone(template.sections)); }}><option value="">Elegir formulario para copiar…</option>{[...new Set(sources.map(form => form.moduleId))].map(moduleId => <optgroup key={moduleId} label={`Formularios de ${sources.find(form => form.moduleId === moduleId)!.moduleName}`}>{sources.filter(form => form.moduleId === moduleId).map(form => <option key={form.formId} value={form.formId}>{form.formName}</option>)}</optgroup>)}</select></InputField>
    {sections.map((section, sectionIndex) => <fieldset className="form-builder-section" key={sectionIndex}>
      <legend>Sección {sectionIndex + 1}</legend>
      <InputField label={`Título de sección ${sectionIndex + 1}`} required><input required maxLength={100} value={section.title} onChange={event => updateSection(sectionIndex, { title: event.target.value })} /></InputField>
      {section.fields.map((field, fieldIndex) => <div className="form-builder-field" key={field.id}>
        <InputField label={`Nombre del campo ${sectionIndex + 1}.${fieldIndex + 1}`} required><input required maxLength={160} value={field.label} onChange={event => updateField(sectionIndex, fieldIndex, { label: event.target.value })} /></InputField>
        <div className="form-grid"><InputField label={`Tipo de campo ${sectionIndex + 1}.${fieldIndex + 1}`}><select value={field.type} onChange={event => updateField(sectionIndex, fieldIndex, { type: event.target.value as Field['type'] })}><option value="text">Texto</option><option value="number">Número</option><option value="check">Estado: OK / MAL</option><option value="yesno">Sí / No</option><option value="switch">START / STOP</option></select></InputField>
        <InputField label={`Unidad del campo ${sectionIndex + 1}.${fieldIndex + 1}`}><input maxLength={30} value={field.unit ?? ''} placeholder="Ej. V, L, °C" onChange={event => updateField(sectionIndex, fieldIndex, { unit: event.target.value })} /></InputField></div>
        <InputField label={`Ayuda del campo ${sectionIndex + 1}.${fieldIndex + 1}`}><input maxLength={300} value={field.hint ?? ''} onChange={event => updateField(sectionIndex, fieldIndex, { hint: event.target.value })} /></InputField>
        <div className="form-builder-actions"><label className="checkbox-line"><input type="checkbox" checked={!field.optional} onChange={event => updateField(sectionIndex, fieldIndex, { optional: !event.target.checked })} />Obligatorio</label><button className="text-button" type="button" aria-label={`Quitar campo ${field.label || fieldIndex + 1}`} onClick={() => updateSection(sectionIndex, { fields: section.fields.filter((_, i) => i !== fieldIndex) })}><Icon name="Trash2" size={15} />Quitar campo</button></div>
      </div>)}
      <div className="form-builder-actions"><button type="button" className="button secondary small" disabled={sections.flatMap(item => item.fields).length >= 100} onClick={() => updateSection(sectionIndex, { fields: [...section.fields, { id: uid('field'), label: '', type: 'text' }] })}><Icon name="Plus" size={15} />Agregar campo</button><button type="button" className="text-button" disabled={sections.length === 1} onClick={() => onChange(sections.filter((_, i) => i !== sectionIndex))}>Quitar sección</button></div>
    </fieldset>)}
    <button className="button secondary small" type="button" disabled={sections.length >= 12} onClick={() => onChange([...sections, { title: '', fields: [{ id: uid('field'), label: '', type: 'text' }] }])}><Icon name="Plus" size={15} />Agregar sección</button>
  </section>;
}
