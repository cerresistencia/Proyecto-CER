import { useState } from 'react';
import { Field, Icon, Modal } from '../../components';

export interface TemporaryAccess { email: string; temporaryPassword: string; }

export function TemporaryAccessResult({ access, onClose }: { access: TemporaryAccess; onClose: () => void }) {
  const [visible, setVisible] = useState(false);
  const [copyMessage, setCopyMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(access.temporaryPassword);
      setCopyMessage('Contraseña copiada.');
    } catch {
      setVisible(true);
      setCopyMessage('Seleccioná la contraseña y copiala manualmente.');
    }
  }
  return <Modal title="Acceso temporal listo" subtitle="Entregá estos datos al integrante por un canal privado." onClose={onClose}>
    <div className="modal-body">
      <Field label="Correo de ingreso"><input name="access-email" autoComplete="username" readOnly value={access.email} /></Field>
      <Field label="Contraseña temporal" hint="Esta contraseña solo se muestra ahora. Al ingresar se le pedirá elegir una nueva."><input name="temporary-password" type={visible ? 'text' : 'password'} autoComplete="new-password" readOnly spellCheck={false} value={access.temporaryPassword} onFocus={event => event.currentTarget.select()} /></Field>
      <div className="form-grid"><button type="button" className="button secondary" aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}</button><button type="button" className="button secondary" onClick={() => void copy()}>Copiar contraseña</button></div>
      <p role="status">{copyMessage}</p>
      <p>Ingresará en <a href={window.location.origin}>{window.location.origin}</a> con su correo y esta contraseña. No necesita esperar un correo de invitación.</p>
    </div>
    <footer className="modal-footer"><button type="button" className="button primary" onClick={onClose}><Icon name="Check" size={16} />Listo</button></footer>
  </Modal>;
}
