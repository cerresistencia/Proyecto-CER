import { useState } from 'react';
import { Field, Icon, Modal } from '../../components';

export interface TemporaryAccess { email: string; temporaryPassword: string; }

export function TemporaryAccessResult({ access, onClose }: { access: TemporaryAccess; onClose: () => void }) {
  const [copyMessage, setCopyMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(access.temporaryPassword);
      setCopyMessage('Contraseña copiada.');
    } catch {
      setCopyMessage('Seleccioná la contraseña y copiala manualmente.');
    }
  }
  return <Modal title="Acceso temporal listo" subtitle="Entregá estos datos al integrante por un canal privado." onClose={onClose}>
    <div className="modal-body">
      <Field label="Correo de ingreso"><input name="access-email" autoComplete="username" readOnly value={access.email} /></Field>
      <Field label="Contraseña inicial" hint="Al ingresar se le pedirá elegir una contraseña personal diferente."><input name="temporary-password" type="text" autoComplete="new-password" readOnly spellCheck={false} value={access.temporaryPassword} onFocus={event => event.currentTarget.select()} /></Field>
      <button type="button" className="button secondary" onClick={() => void copy()}>Copiar contraseña</button>
      <p role="status">{copyMessage}</p>
      <p>Ingresará en <a href={window.location.origin}>{window.location.origin}</a> con su correo y esta contraseña. No necesita esperar un correo de invitación.</p>
    </div>
    <footer className="modal-footer"><button type="button" className="button primary" onClick={onClose}><Icon name="Check" size={16} />Listo</button></footer>
  </Modal>;
}
