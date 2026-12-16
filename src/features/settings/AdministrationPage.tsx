import type { AppActions } from '../../app/actions';
import { PageHeader } from '../../components';
import { canAdmin, canManage } from '../../domain';
import { SectionTabs } from '../../shared/ui/SectionTabs';
import { useApp } from '../../store';
import { UsersPage } from '../users/UsersPage';
import { ModulesPage } from '../modules/ModulesPage';
import { SettingsPage } from './SettingsPage';

export function AdministrationPage({ actions, view, onViewChange }: { actions: AppActions; view?: string; onViewChange: (view: string) => void }) {
  const { user } = useApp();
  const admin = canAdmin(user), manage = canManage(user);
  const active = !admin ? 'modules' : view === 'modules' ? 'modules' : view === 'center' ? 'center' : 'team';
  const tabs = admin ? [{ value: 'team', label: 'Personas y permisos' }, { value: 'modules', label: 'Módulos' }, { value: 'center', label: 'Preferencias' }] : [{ value: 'modules', label: 'Módulos' }];
  return <>
    <PageHeader title="Administración" description="Personas, permisos y preferencias del centro." />
    {manage && <SectionTabs label="Vistas de administración" page="settings" value={active} items={tabs} onChange={onViewChange} />}
    {active === 'team' ? <UsersPage actions={actions} embedded /> : active === 'modules' ? <ModulesPage /> : <SettingsPage embedded />}
  </>;
}
