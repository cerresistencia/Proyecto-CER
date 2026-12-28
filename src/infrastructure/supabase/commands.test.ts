import {taskFormId} from '../../modules/controlForms';
import {archiveInWorkspace} from '../../features/modules/archive';
import {describe,it,expect} from 'vitest';
import {createSeed,createGeneralModule} from '../../data';
import {workspaceCommands} from './commands';
import {createMaintenanceRecord,registerRecordInWorkspace} from '../../features/records/application/registerRecord';
describe('comandos de backend',()=>{
 it('envía solo el formulario afectado',()=>{const before=createSeed();const next={...before,forms:before.forms!.map((item,index)=>index?item:{...item,name:'Actualizado'})};expect(workspaceCommands(before,next).map(c=>c.kind)).toEqual(['form']);});
 it('registro y avance no generan dos operaciones independientes',()=>{const before=createSeed(),task=before.tasks[0];const record=createMaintenanceRecord({module:task.module,taskId:task.id,date:'2026-10-26',userId:before.users[0].id,hasIssue:false,values:{},notes:'',photos:[]});const commands=workspaceCommands(before,registerRecordInWorkspace(before,record));expect(commands.map(c=>c.kind)).toEqual(['record']);});
 it('rechaza eliminación de históricos',()=>{const before=createSeed();expect(()=>workspaceCommands(before,{...before,records:[]})).toThrow('No se permite eliminar controles');});
});

describe('eliminación lógica de módulos y formularios',()=>{
 it('envía solo el archivo del módulo aunque una programación ya estuviera archivada',()=>{
  const before=createSeed(),task=before.tasks[0],at='2026-01-01T00:00:00Z';
  before.tasks=before.tasks.map(t=>t.id===task.id?{...t,active:false,archivedAt:at}:t);
  const after=archiveInWorkspace(before,'module',task.module,'Retiro de módulo de prueba','2026-02-01T00:00:00Z');
  expect(workspaceCommands(before,after).map(c=>c.kind)).toEqual(['archive-module']);
  expect(after.tasks.find(t=>t.id===task.id)?.archivedAt).toBe(at);
  expect(after.records).toBe(before.records);
 });
 it('no reenvía una programación previamente archivada al eliminar su formulario',()=>{
  const before=createSeed(),task=before.tasks[0];
  before.tasks=before.tasks.map(t=>t.id===task.id?{...t,active:false,archivedAt:'2026-01-01T00:00:00Z'}:t);
  const after=archiveInWorkspace(before,'form',taskFormId(task),'Retiro de formulario de prueba');
  expect(workspaceCommands(before,after).map(c=>c.kind)).toEqual(['archive-form']);
 });
 it('conserva cambios independientes de otros módulos',()=>{
  const before=createSeed(),target=before.tasks[0],other=before.tasks.find(t=>t.module!==target.module)!;
  const after=archiveInWorkspace(before,'module',target.module,'Retiro de módulo de prueba');
  after.tasks=after.tasks.map(t=>t.id===other.id?{...t,title:'Nombre actualizado'}:t);
  expect(workspaceCommands(before,after).map(c=>c.kind)).toEqual(['archive-module','task']);
 });
 it('un módulo nuevo se guarda sin convertirlo en un formulario',()=>{
  const before=createSeed(),module=createGeneralModule('custom-00000000-0000-4000-8000-000000000088','GAEL');
  const after={...before,modules:[...before.modules!,module]};
  expect(workspaceCommands(before,after).map(c=>c.kind)).toEqual(['module']);
 });
});
