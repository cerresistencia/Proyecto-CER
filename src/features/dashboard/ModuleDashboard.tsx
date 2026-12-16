import { useState } from 'react';
import type { AppActions } from '../../app/actions';
import { Empty, Icon, ModuleIcon, PageHeader } from '../../components';
import { allowed } from '../../domain';
import { activeForms, activeModules } from '../../modules/controlForms';
import { SearchField } from '../../shared/ui/filters';
import { useApp } from '../../store';

export function ModuleDashboard({ actions }: { actions: AppActions }) {
  const { data, user } = useApp();
  const [query, setQuery] = useState('');
  const modules = activeModules(data).filter(m => allowed(user, m.id) && m.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <PageHeader title="Módulos de control" description="Elegí un módulo para realizar controles o consultar su historial." />
    <div className="sector-toolbar"><SearchField value={query} onChange={setQuery} placeholder="Buscar un módulo…" /></div>
    <div className="module-grid sector-grid">{modules.map(module => <article className="module-card sector-card" key={module.id}>
      <div className="sector-card-heading"><ModuleIcon module={module.id} /></div><h2>{module.name}</h2>
      <p className="location">{activeForms(data, module.id).length} {activeForms(data, module.id).length === 1 ? 'formulario disponible' : 'formularios disponibles'}</p>
      <div className="sector-actions"><button className="button primary" disabled={!activeForms(data, module.id).length} onClick={() => actions.newRecord(module.id)}><Icon name="Plus" size={17} />Nuevo control</button>
        <button className="button secondary" onClick={() => actions.navigate('records', module.id)}><Icon name="ClipboardCheck" size={17} />Ver historial</button></div>
    </article>)}</div>
    {!modules.length && <div className="panel"><Empty title="No hay módulos disponibles" description="Revisá la búsqueda o consultá tus permisos." /></div>}
  </>;
}
