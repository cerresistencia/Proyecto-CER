import { useEffect, useState } from 'react';
import { Icon, ModuleIcon } from '../../components';
import { canManage } from '../../domain';
import { activeModules, activeForms } from '../../modules/controlForms';
import { useApp } from '../../store';
import type { ControlForm, Module } from '../../types';
import { ModuleForm } from './ModuleForm';
import { ControlFormEditor } from './ControlFormEditor';
import { ArchiveDialog } from './ArchiveDialog';

export function ModulesPage() {
  const { data, user } = useApp();
  const [savedId, setSavedId] = useState<string | null>(null);
  useEffect(() => {
    if (!savedId) return;
    const element = document.getElementById(`module-${savedId}`);
    element?.scrollIntoView({ block: 'start' });
    element?.focus({ preventScroll: true });
    if (element) setSavedId(null);
  }, [savedId, data.modules]);
  const [editing, setEditing] = useState<Module | 'new' | null>(null);
  const [form, setForm] = useState<{ module: Module['id']; item?: ControlForm } | null>(null);
  const [archive, setArchive] = useState<{ kind: 'module' | 'form'; id: string; name: string } | null>(null);
  if (!canManage(user)) return null;
  return <><div className="team-actions"><p>Organizá los formularios de cada módulo.</p><button className="button primary" onClick={() => setEditing('new')}><Icon name="Plus" size={17} />Agregar módulo</button></div>
    {activeModules(data).map(module => <section className="panel module-admin-card" id={`module-${module.id}`} aria-labelledby={`module-title-${module.id}`} tabIndex={-1} key={module.id}>
      <div className="module-admin-row module-admin-heading"><ModuleIcon module={module.id} small /><div><small className="module-kind-label">Módulo</small><h2 id={`module-title-${module.id}`}>{module.name}</h2>{module.description && <small>{module.description}</small>}</div>
        <button className="button secondary small" onClick={() => setEditing(module)}>Editar módulo</button>
        <button className="button danger-ghost small" onClick={() => setArchive({ kind: 'module', id: module.id, name: module.name })}>Eliminar módulo</button>
      </div>
      {activeForms(data, module.id).map(item => <div className="module-admin-row module-form-row" key={item.id}><Icon name="ClipboardCheck" size={18} /><div><small className="module-kind-label">Formulario</small><h3>{item.name}</h3><small>{item.frequency}</small></div>
        <button className="button secondary small" onClick={() => setForm({ module: module.id, item })}>Editar formulario</button>
        <button className="button danger-ghost small" onClick={() => setArchive({ kind: 'form', id: item.id, name: item.name })}>Eliminar formulario</button>
      </div>)}
      <div className="module-admin-row module-form-actions">{!activeForms(data, module.id).length && <p>El módulo está guardado. Agregá su primer formulario para poder programar controles.</p>}<button className="text-button" onClick={() => setForm({ module: module.id })}><Icon name="Plus" size={16} />Agregar formulario</button></div>
    </section>)}
    {editing && <ModuleForm module={editing === 'new' ? undefined : editing} onSaved={saved => setSavedId(saved.id)} onClose={() => setEditing(null)} />}
    {form && <ControlFormEditor module={form.module} form={form.item} onClose={() => setForm(null)} />}
    {archive && <ArchiveDialog {...archive} onClose={() => setArchive(null)} />}
  </>;
}
