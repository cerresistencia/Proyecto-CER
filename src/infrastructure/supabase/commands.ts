import type { Workspace } from '../../types';
import { workspaceForms, taskFormId } from '../../modules/controlForms';
export interface WorkspaceCommand {kind:'module'|'form'|'archive-module'|'archive-form'|'archive-task'|'cancel-task'|'task'|'profile'|'training'|'settings'|'record'|'void';data:unknown;duplicateApproved?:boolean;}
const changed=(a:unknown,b:unknown)=>JSON.stringify(a)!==JSON.stringify(b);
export function workspaceCommands(before:Workspace,after:Workspace):WorkspaceCommand[] {
 const commands:WorkspaceCommand[]=[];
 const archivedModules=new Set<string>(), archivedForms=new Set<string>();
 for(const module of after.modules??[]){
  const old=before.modules?.find(item=>item.id===module.id);
  if(old && !old.archivedAt && module.archivedAt){archivedModules.add(module.id);commands.push({kind:'archive-module',data:{id:module.id,reason:module.archiveReason}});}
  else if(changed(old,module))commands.push({kind:'module',data:module});
 }
 if(before.modules?.some(old=>!after.modules?.some(item=>item.id===old.id)))throw new Error('Usá la eliminación confirmada del módulo.');
 for(const form of workspaceForms(after)){
  const old=workspaceForms(before).find(item=>item.id===form.id);
  if(old && !old.archivedAt && form.archivedAt){archivedForms.add(form.id);if(!archivedModules.has(form.module))commands.push({kind:'archive-form',data:{id:form.id,reason:form.archiveReason}});}
  else if(changed(old,form) && !archivedModules.has(form.module))commands.push({kind:'form',data:form});
 }
 const records=after.records.filter(r=>!before.records.some(old=>old.id===r.id));
 const advanced=new Set(records.filter(r=>!r.supersedesId).map(r=>r.taskId));
 for(const r of after.records)if(before.records.some(old=>old.id===r.id && old.status==='active') && r.status==='voided')advanced.add(r.taskId);
 for(const [key,kind] of [['tasks','task'],['users','profile'],['training','training']] as const){
  if(before[key].some(old=>!after[key].some(item=>item.id===old.id)))throw new Error('No se permite eliminar entidades desde este formulario.');
  for(const item of after[key])if(changed(before[key].find(row=>row.id===item.id),item) && !(key==='tasks' && advanced.has(item.id))){
   if(key==='tasks'){
    const task=item as Workspace['tasks'][number],old=before.tasks.find(row=>row.id===task.id);
    if(archivedModules.has(task.module) || archivedForms.has(taskFormId(task)))continue;
    if(old){
     if(!old.archivedAt && task.archivedAt){if(!archivedModules.has(task.module) && !archivedForms.has(taskFormId(task)))commands.push({kind:'archive-task',data:{id:task.id,reason:task.archiveReason}});continue;}
     const added=(task.cancellations??[]).filter(entry=>!old.cancellations?.some(previous=>previous.date===entry.date));
     if(added.length===1){commands.push({kind:'cancel-task',data:{id:task.id,date:added[0].date,scope:'date',reason:added[0].reason}});continue;}
     if(task.cancelledFrom && task.cancelledFrom!==old.cancelledFrom){commands.push({kind:'cancel-task',data:{id:task.id,date:task.cancelledFrom,scope:'series',reason:task.cancellationReason}});continue;}
    }
   }
   commands.push({kind,data:item});
  }
 }
 if(changed(before.settings,after.settings))commands.push({kind:'settings',data:after.settings});
 for(const r of records)commands.push({kind:'record',data:r,duplicateApproved:r.duplicateApproved===true});
 for(const r of after.records){const old=before.records.find(item=>item.id===r.id);
  if(old && old.status==='active' && r.status==='voided')commands.push({kind:'void',data:{id:r.id,voidReason:r.voidReason}});
  else if(old && changed(old,r) && !records.some(item=>item.supersedesId===old.id))throw new Error('Los controles guardados requieren una rectificación.');
 }
 if(before.records.some(old=>!after.records.some(item=>item.id===old.id)))throw new Error('No se permite eliminar controles.');
 return commands;
}
