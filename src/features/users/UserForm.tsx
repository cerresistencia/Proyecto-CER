import { useRef, useState, type FormEvent } from 'react';
import { Field, Icon, Modal } from '../../components';
import { workspaceModules } from '../../data';
import { initials, uid } from '../../domain';
import { usePersistentSave } from '../../hooks/usePersistentSave';
import { useApp } from '../../store';
import type { TeamUser } from '../../types';
import {supabase} from '../../infrastructure/supabase/client';
import { TemporaryAccessResult, type TemporaryAccess } from './TemporaryAccessResult';

export function UserForm({ member, onClose }: { member?: TeamUser; onClose: () => void }) {
  const { data, user, toast,remote,refresh } = useApp();
  const catalog = workspaceModules(data);
  const [inviting,setInviting]=useState(false);
  const accessLock = useRef(false);
  const [accessMode, setAccessMode] = useState<'temporary' | 'invite'>('temporary');
  const [access, setAccess] = useState<TemporaryAccess | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [error, setError] = useState('');
  const { save, submitting, saveError } = usePersistentSave();
  const [draft, setDraft] = useState<TeamUser>(member ?? { id: uid('user'), name: '', email: '', role: 'Operador', modules: [], initials: '', active: true });
  const own = member?.id === user.id;
  const changedProfile = Boolean(member && JSON.stringify(member) !== JSON.stringify(draft));

  async function issueAccess(body: Record<string, unknown>) {
    if (accessLock.current) return;
    accessLock.current = true;
    setInviting(true);
    setError('');
    try {
      const { data: issued, error: accessError } = await supabase!.functions.invoke('cer-invite', { body });
      if (accessError) {
        let detail = 'No se pudo completar el acceso. Conservá los datos y volvé a intentar.';
        if (accessError.context instanceof Response) {
          const result = await accessError.context.json().catch(() => null);
          if (typeof result?.message === 'string') detail = result.message;
        }
        setError(detail); return;
      }
      if (body.mode === 'invite') {
        await refresh(); toast('Invitación enviada y perfil creado.'); onClose(); return;
      }
      if (typeof issued?.temporaryPassword !== 'string' || typeof issued?.email !== 'string') {
        setError('No se recibieron los datos del acceso. Revisá el integrante antes de volver a generar una contraseña.'); return;
      }
      setAccess({ email: issued.email, temporaryPassword: issued.temporaryPassword });
      await refresh();
    } catch {
      setError('No se pudo confirmar el acceso. Revisá el integrante antes de volver a generar una contraseña.');
    } finally {
      accessLock.current = false;
      setInviting(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const name = draft.name.trim();
    const email = draft.email.trim().toLowerCase();
    if (!draft.modules.length && draft.role !== 'Administrador') { setError('Asigná al menos un módulo.'); return; }
    if (data.users.some(item => item.id !== draft.id && item.email.trim().toLowerCase() === email)) { setError('Este correo ya está registrado.'); return; }
    setError('');
    if(remote && !member){
      await issueAccess({mode:accessMode,name,email,role:draft.role,modules:draft.modules});return;
    }
    const next = { ...draft, name, email, initials: initials(name), modules: draft.role === 'Administrador' ? catalog.map(module => module.id) : draft.modules };
    if (!await save(workspace => ({ ...workspace, users: member ? workspace.users.map(item => item.id === member.id ? next : item) : [...workspace.users, next] }))) return;
    toast(remote?'Perfil actualizado.':'Perfil guardado en la vista previa.');
    onClose();
  }

  if (access) return <TemporaryAccessResult access={access} onClose={onClose} />;

  return <Modal title={member ? 'Editar perfil' : 'Agregar integrante'} subtitle="Configurá el rol y los módulos a los que tendrá acceso." onClose={() => { if (!accessLock.current && !submitting) onClose(); }}>
    <form method="post" onSubmit={submit}>
      <div className="modal-body">
        {remote && !member && <fieldset>
          <legend>Forma de acceso</legend>
          <label className="checkbox-line"><input type="radio" name="access-mode" value="temporary" checked={accessMode === 'temporary'} onChange={() => setAccessMode('temporary')} />Generar contraseña temporal</label>
          <label className="checkbox-line"><input type="radio" name="access-mode" value="invite" checked={accessMode === 'invite'} onChange={() => setAccessMode('invite')} />Enviar invitación por correo</label>
          <p className="muted small-text">{accessMode === 'temporary' ? 'Al crear el integrante verás una contraseña para entregársela. Al ingresar se le pedirá cambiarla.' : 'La persona elegirá su contraseña desde el enlace recibido. Requiere que el envío de correo esté configurado.'}</p>
        </fieldset>}
        <Field label="Nombre y apellido" required><input name="member-name" autoComplete="name" required value={draft.name} onChange={event => setDraft(current => ({ ...current, name: event.target.value }))} /></Field>
        <Field label="Correo electrónico" required hint={remote && member ? 'El correo de acceso se administra desde Supabase Auth.' : undefined}><input name="member-email" autoComplete="email" autoCapitalize="none" spellCheck={false} type="email" required disabled={remote && Boolean(member)} value={draft.email} onChange={event => setDraft(current => ({ ...current, email: event.target.value }))} placeholder="nombre@centro.com" /></Field>
        <Field label="Rol" hint={own ? 'Tu propio rol no puede modificarse desde esta sesión.' : undefined}>
          <select name="member-role" disabled={own} value={draft.role} onChange={event => setDraft(current => ({ ...current, role: event.target.value as TeamUser['role'] }))}><option>Administrador</option>{!remote && <option>Supervisor</option>}<option>Enfermería</option><option>Operador</option></select>
        </Field>
        <div className="form-subtitle">Módulos habilitados</div>
        <div className="permissions-grid">{catalog.map(module => <label key={module.id} className="checkbox-line"><input type="checkbox" checked={draft.role === 'Administrador' || draft.modules.includes(module.id)} disabled={draft.role === 'Administrador'} onChange={event => setDraft(current => ({ ...current, modules: event.target.checked ? [...current.modules, module.id] : current.modules.filter(item => item !== module.id) }))} />{module.name}</label>)}</div>
        {member && !own && <label className="checkbox-line mt"><input type="checkbox" checked={draft.active} onChange={event => setDraft(current => ({ ...current, active: event.target.checked }))} />Perfil activo</label>}
        {remote && member && !own && <section aria-label="Acceso del integrante">
          <h3>Contraseña de acceso</h3>
          {!member.active ? <p>El perfil está inactivo. Activá y guardá su perfil antes de generar una contraseña.</p> : changedProfile ? <p>Guardá los cambios del perfil y volvé a abrirlo para generar una contraseña.</p> : confirmReset ? <>
            <p>Se reemplazará su contraseña actual. Entregá la nueva clave únicamente al integrante identificado.</p>
            <div className="form-grid">
              <button type="button" className="button secondary" disabled={inviting} onClick={() => setConfirmReset(false)}>Cancelar cambio de contraseña</button>
              <button type="button" className="button primary" disabled={inviting} onClick={() => void issueAccess({ mode: 'reset', userId: member.id })}>{inviting ? 'Generando…' : 'Confirmar contraseña temporal'}</button>
            </div>
          </> : <button type="button" className="button secondary" disabled={inviting || submitting} onClick={() => setConfirmReset(true)}>Generar contraseña temporal</button>}
        </section>}
        <div className="inline-notice"><Icon name="Monitor" /><span>{remote ? 'Los permisos se verifican en el servidor. Cada integrante usa su propia cuenta.' : 'Los perfiles permiten probar la interfaz. Las invitaciones se conectarán con el backend.'}</span></div>
        {(error || saveError) && <p className="form-error" role="alert">{error || saveError}</p>}
      </div>
      <footer className="modal-footer">
        <button type="button" className="button secondary" disabled={submitting || inviting} onClick={onClose}>Cancelar</button>
        <button type="submit" className="button primary" disabled={submitting || inviting}>{submitting || inviting ? 'Guardando…' : remote && !member ? accessMode === 'temporary' ? 'Crear acceso' : 'Invitar integrante' : 'Guardar perfil'}<Icon name="Check" size={16} /></button>
      </footer>
    </form>
  </Modal>;
}
