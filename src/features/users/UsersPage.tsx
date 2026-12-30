import { useState } from 'react';
import type { AppActions } from '../../app/actions';
import { Avatar, Badge, Empty, Icon, PageHeader } from '../../components';
import { canAdmin } from '../../domain';
import { activeModules } from '../../modules/controlForms';
import { SearchField } from '../../shared/ui/filters';
import { useApp } from '../../store';

const roleDescriptions = [
  ['Administrador', 'Administra usuarios, permisos y responsables. Tiene acceso a todas las funciones.', 'ShieldCheck'],
  ['Supervisor', 'Gestiona módulos, formularios y programaciones. Consulta reportes y realiza o elimina controles.', 'Users'],
  ['Enfermero', 'Realiza controles, consulta su historial autorizado y elimina registros realizados.', 'Users'],
] as const;

export function UsersPage({ actions, embedded = false }: { actions: AppActions; embedded?: boolean }) {
  const { data, user,remote } = useApp();
  const [query, setQuery] = useState('');
  const activeIds = new Set(activeModules(data).map(module => module.id));
  const users = data.users.filter(member => `${member.name} ${member.email}`.toLowerCase().includes(query.toLowerCase()));

  if (!canAdmin(user)) return <Empty icon="ShieldCheck" title="Acceso de administración" description="La gestión de integrantes está disponible para el perfil administrador." />;

  return <>{!embedded && <PageHeader title="Personas y permisos" description="Administrá los accesos del equipo." />}<div className="team-actions"><p>Integrantes y acceso a los módulos de CER.</p><button className="button primary" onClick={() => actions.editUser()}><Icon name="Plus" size={17} />Agregar integrante</button></div><details className="role-help"><summary>¿Qué puede hacer cada perfil?</summary>{roleDescriptions.map(([role, description]) => <p key={role}><strong>{role}:</strong> {description}</p>)}</details><section className="panel"><div className="filter-bar"><SearchField value={query} onChange={setQuery} placeholder="Buscar integrante o correo…" /><span className="muted">{users.length} integrantes</span></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Integrante</th><th>Rol</th><th>Acceso a módulos</th><th>Estado</th><th /></tr></thead><tbody>{users.map(member => <tr key={member.id}><td><span className="user-cell"><Avatar initials={member.initials} /><span><strong>{member.name}{member.id === user.id && <small className="you-label">Vos</small>}</strong><small>{member.email}</small></span></span></td><td><span className="role-pill">{member.role}</span></td><td><span className="muted">{['Administrador', 'Supervisor'].includes(member.role) ? 'Todos los módulos' : `${member.modules.filter(id => activeIds.has(id)).length} módulos asignados`}</span></td><td><Badge>{member.active ? 'Activo' : 'Inactivo'}</Badge></td><td><button className="icon-button" aria-label={`Editar ${member.name}`} onClick={() => actions.editUser(member)}><Icon name="Pencil" size={16} /></button></td></tr>)}{!users.length && <tr><td colSpan={5}><Empty icon="Search" title="No encontramos integrantes" description="Probá con otro nombre o correo." /></td></tr>}</tbody></table></div><div className="panel-bottom"><Icon name="Monitor" size={15} /><span>{remote?'Cada integrante utiliza una cuenta personal. Los permisos se verifican en el servidor.':'Perfiles de demostración. Podés probarlos desde el menú de tu perfil.'}</span></div></section></>;
}

