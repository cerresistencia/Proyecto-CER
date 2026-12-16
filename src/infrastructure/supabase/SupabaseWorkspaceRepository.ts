import type { WorkspaceRepository } from '../persistence';
import type { Attachment,Workspace } from '../../types';
import { backendMessage,supabase } from './client';
import { workspaceCommands } from './commands';
export class SupabaseWorkspaceRepository implements WorkspaceRepository {
 readonly remote=true;
 private snapshot:Workspace|undefined;
 private pending:{fingerprint:string;operationId:string}|undefined;
 async load():Promise<Workspace>{
  const {data,error}=await supabase!.rpc('cer_workspace');
  if(error)throw new Error(backendMessage(error));
  if(!data || !Array.isArray(data.users))throw new Error('Tu cuenta todavía no tiene un perfil activo de CER. Contactá a Administración.');
  const workspace=data as Workspace;
  workspace.tasks=workspace.tasks.map(t=>({...t,assignedTo:t.assignedTo??''}));
  workspace.records=workspace.records.map(r=>({...r,photos:r.photos.map(photo=>({...photo,data:new Blob()}))}));
  this.snapshot=workspace;return workspace;
 }
 async save(next:Workspace):Promise<void>{
  if(!this.snapshot)throw new Error('Primero cargá la información del servidor.');
  const commands=workspaceCommands(this.snapshot,next);if(!commands.length)return;
  for(const command of commands)if(command.kind==='record')command.data={...(command.data as object),createdAt:undefined};
  const fingerprint=JSON.stringify(commands,(key,value)=>key==='data' && value instanceof Blob ? undefined:value);
  if(this.pending?.fingerprint!==fingerprint)this.pending={fingerprint,operationId:crypto.randomUUID()};
  for(const command of commands.filter(item=>item.kind==='record')){
   const record=command.data as Workspace['records'][number];const photos:Attachment[]=[];
   for(const photo of record.photos){
    if(photo.storagePath){photos.push(photo);continue;}
    if(!photo.data.size || photo.data.size>5242880 || photo.name.length>200)throw new Error('El archivo está vacío o excede el tamaño permitido (5 MB).');
    const body=new FormData();
    body.set('file',photo.data,photo.name);body.set('module',record.module);
    body.set('operationId',this.pending.operationId);body.set('photoId',photo.id);
    const {data:uploaded,error}=await supabase!.functions.invoke('cer-evidence',{body,timeout:90000});
    if(error){
     let message='No se pudo optimizar y subir la evidencia. Conservá el formulario.';
     if(error.context instanceof Response){const response=await error.context.json().catch(()=>null);if(typeof response?.message==='string')message=response.message;}
     throw new Error(message);
    }
    if(typeof uploaded?.path!=='string' || !uploaded.path.startsWith(`${record.module}/${record.userId}/${this.pending.operationId}/`) || !['image/webp','application/gzip','application/octet-stream'].includes(uploaded.mime))throw new Error('El servidor no confirmó un archivo válido. Conservá el formulario.');
    photos.push({...photo,name:uploaded.mime==='image/webp'?photo.name.replace(/\.[^.]+$/,'').slice(0,180)+'.webp':photo.name,type:uploaded.mime,compression:uploaded.compression,storagePath:uploaded.path});
   }
   command.data={...record,createdAt:undefined,photos};
  }
  const {error}=await supabase!.rpc('cer_apply_changes',{p_operation_id:this.pending.operationId,p_expected_revision:this.snapshot.serverRevision,p_commands:commands});
  if(error)throw new Error(backendMessage(error));
  this.pending=undefined;
  this.snapshot={...next,serverRevision:(this.snapshot.serverRevision??0)+1};
 }
}
