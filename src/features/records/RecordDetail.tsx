import { useRef, useState, type FormEvent } from 'react';
import { Badge, Field, Icon, Modal, ModuleIcon, Photo } from '../../components';
import { moduleById } from '../../data';
import { canModifyRecord, canCorrectRecord, formatDate } from '../../domain';
import { useApp } from '../../store';
import type { MaintenanceRecord } from '../../types';
import { voidRecordInWorkspace } from './application/voidRecord';

const statusLabel = (record: MaintenanceRecord) => record.status === 'active' ? (record.result === 'ok' ? 'Conforme' : 'Con observaciones') : record.status === 'superseded' ? 'Rectificado' : 'Anulado';

export function RecordDetail({ record, onClose, onCorrect }: { record: MaintenanceRecord; onClose: () => void; onCorrect: () => void }) {
  const { data, user, update, toast } = useApp();
  const [voiding, setVoiding] = useState(false);
  const [voidSubmitting, setVoidSubmitting] = useState(false);
  const voidLock = useRef(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const module = record.formDefinition ?? moduleById(record.module, data.modules);
  const owner = data.users.find(item => item.id === record.userId);
  const events = data.auditEvents.filter(event => event.entityId === record.id || event.relatedEntityId === record.id).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const mutable = canModifyRecord(user, record);

  async function voidRecord(event: FormEvent) {
    event.preventDefault();
    if (voidSubmitting || voidLock.current) return;
    const cleanReason = reason.trim();
    if (cleanReason.length < 10) {
      setError('Explicá el motivo de la anulación con al menos 10 caracteres.');
      return;
    }
    voidLock.current = true;
    setVoidSubmitting(true);
    setError('');
    const saved = await update(workspace => voidRecordInWorkspace(workspace, user, record.id, cleanReason));
    if (!saved) {
      voidLock.current = false;
      setVoidSubmitting(false);
      setError('No se pudo confirmar la anulación. El registro continúa vigente.');
      return;
    }
    toast('Registro anulado. La planificación se actualizó y el historial se conserva.');
    onClose();
  }

  return <Modal title="Detalle del registro" subtitle={`${record.id} · Revisión ${record.revision}`} onClose={onClose} wide>
    <div className="modal-body">
      <div className="detail-summary"><div className="form-intro"><ModuleIcon module={record.module} /><div><h3>{module.name}</h3><p>{record.formDefinition?.formName ?? 'Control general'}</p></div></div><Badge>{statusLabel(record)}</Badge></div>
      {record.status !== 'active' && <div className={`record-lifecycle-banner ${record.status}`}><Icon name={record.status === 'voided' ? 'Ban' : 'History'} /><div><strong>{record.status === 'voided' ? 'Este registro fue anulado' : 'Existe una rectificación posterior'}</strong><span>{record.status === 'voided' ? record.voidReason : `Nueva versión: ${record.supersededById ?? 'consultar historial'}`}</span></div></div>}
      <div className="detail-metadata"><div><span>Fecha del control</span><strong>{formatDate(record.date)}</strong></div><div><span>Responsable</span><strong>{owner?.name ?? 'Sin asignar'}</strong></div><div><span>Formulario</span><strong>{record.formDefinition?.formName ?? 'Control general'}</strong></div></div>
      {module.sections.map((section, sectionIndex) => <section className="detail-section" key={sectionIndex}><h3>{section.title}</h3>{section.fields.map(field => <div className="detail-row" key={field.id}><span>{field.label}</span><strong className={record.values[field.id] === 'MAL' ? 'text-red' : ''}>{record.values[field.id] || 'Sin registrar'} {record.values[field.id] && field.unit}</strong></div>)}</section>)}
      <section className="detail-section"><h3>Observaciones</h3><p className="preserve-lines">{record.notes || 'Sin observaciones adicionales.'}</p></section>
      {record.photos.length > 0 && <section className="detail-section"><h3>Archivos adjuntos</h3><div className="photo-grid categorized">{record.photos.map(photo => <figure key={photo.id}><Photo attachment={photo} />{photo.category && <figcaption>{photo.category}</figcaption>}</figure>)}</div></section>}
      <section className="detail-section audit-section"><h3>Trazabilidad del registro</h3><div className="audit-timeline"><div><span><Icon name="FilePlus2" size={14} /></span><p><strong>Registro creado</strong><small>{new Date(record.createdAt).toLocaleString('es-AR')} · {owner?.name ?? 'Sin asignar'}</small></p></div>{events.map(item => { const actor = data.users.find(member => member.id === item.actorId); return <div key={item.id}><span><Icon name={item.action === 'record.voided' ? 'Ban' : item.action === 'record.corrected' ? 'History' : 'Check'} size={14} /></span><p><strong>{item.summary}</strong><small>{new Date(item.occurredAt).toLocaleString('es-AR')} · {actor?.name ?? 'Usuario no disponible'}</small></p></div>; })}</div></section>
      {voiding && <form className="void-record-panel" onSubmit={voidRecord}><div><Icon name="TriangleAlert" /><span><strong>Eliminar del historial operativo</strong><small>El registro se retirará del historial operativo y se conservará para auditoría. Si corresponde a un control programado sin otro registro vigente, volverá a pendientes.</small></span></div><Field label="Motivo de eliminación" required hint="Indicá por qué el registro no debe considerarse vigente."><textarea autoFocus required minLength={10} rows={3} value={reason} disabled={voidSubmitting} onChange={event => setReason(event.target.value)} /></Field>{error && <p className="form-error" role="alert">{error}</p>}<div><button className="button secondary" type="button" disabled={voidSubmitting} onClick={() => { setVoiding(false); setError(''); }}>Cancelar</button><button className="button danger" type="submit" disabled={voidSubmitting}><Icon name="Ban" size={16} />{voidSubmitting ? 'Anulando…' : 'Confirmar eliminación'}</button></div></form>}
    </div>
    <footer className="modal-footer"><span className="muted">Registrado el {formatDate(record.createdAt.slice(0, 10))}</span><div className="record-detail-actions">{mutable && !voiding && <>{canCorrectRecord(user, record) && <button className="button secondary" onClick={onCorrect}><Icon name="History" size={16} />Rectificar</button>}<button className="button danger-ghost" onClick={() => setVoiding(true)}><Icon name="Ban" size={16} />Eliminar</button></>}<button className="button primary" onClick={onClose}>Listo<Icon name="Check" size={16} /></button></div></footer>
  </Modal>;
}
