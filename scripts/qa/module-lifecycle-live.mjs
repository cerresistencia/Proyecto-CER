import {execFileSync} from 'node:child_process';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {randomUUID} from 'node:crypto';import assert from 'node:assert/strict';import {loadEnv} from 'vite';import {createClient} from '@supabase/supabase-js';import {moduleLifecycleFlow} from './module-lifecycle-browser.mjs';
if(!process.argv.includes('--run'))throw Error('Requiere --run para pruebas remotas autorizadas.');
const project='pnqsvmtmkceznoswpgfz',env=loadEnv('development',process.cwd(),'VITE_');assert.equal(new URL(env.VITE_SUPABASE_URL).hostname,project+'.supabase.co');
const run=args=>execFileSync('./node_modules/.bin/supabase',args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:180000});
const sql=q=>{try{return JSON.parse(run(['db','query','--linked',q])).rows;}catch(e){let message='No se confirmó la consulta SQL.';try{message=JSON.parse(String(e.stdout)).error?.message??message;}catch{}throw Error(message);}};
const keys=JSON.parse(run(['projects','api-keys','--project-ref',project,'--reveal','--output','json'])),key=(keys.find(k=>k.type==='secret')??keys.find(k=>k.name==='service_role')).api_key;
const options={auth:{persistSession:false,autoRefreshToken:false}},infra=createClient(env.VITE_SUPABASE_URL,key,options),client=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_PUBLISHABLE_KEY,options);
const prefix='qa-modules-'+randomUUID(),short=prefix.slice(-8),name='QA módulos '+short,report={project,executedAt:new Date().toISOString(),result:'RUNNING',browser:[]};let browser,account;
const snapshot=()=>sql("select jsonb_build_object('moduleFingerprint',(select md5(coalesce(string_agg(to_jsonb(m)::text,'' order by m.id),'')) from cer_modules m),'formFingerprint',(select md5(coalesce(string_agg(to_jsonb(f)::text,'' order by f.id),'')) from cer_forms f),'taskFingerprint',(select md5(coalesce(string_agg(to_jsonb(t)::text,'' order by t.id),'')) from cer_tasks t),'profiles',(select count(*) from cer_profiles),'authUsers',(select count(*) from auth.users),'modules',(select count(*) from cer_modules),'forms',(select count(*) from cer_forms),'tasks',(select count(*) from cer_tasks),'records',(select count(*) from cer_records),'recordFingerprint',(select md5(coalesce(string_agg(to_jsonb(r)::text,'' order by r.id),'')) from cer_records r),'roleFingerprint',(select md5(coalesce(string_agg(jsonb_build_object('id',id,'role',role,'active',active,'owner_protected',owner_protected)::text,'' order by id),'')) from cer_profiles)) snapshot")[0].snapshot;
try{
 report.before=snapshot();
 const email=prefix+'@example.com',password=randomUUID()+randomUUID(),created=await infra.auth.admin.createUser({email,password,email_confirm:true});assert.ifError(created.error);account=created.data.user.id;
 sql(`insert into cer_profiles(id,name,email,role,modules,active) values('${account}','${name}','${email}','Administrador','{}',true)`);assert.ifError((await client.auth.signInWithPassword({email,password})).error);
 const {chromium}=await import(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});mkdirSync('output/playwright/module-lifecycle',{recursive:true});
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport,reducedMotion:'reduce'}),page=await context.newPage(),errors=[],batches=[];page.setDefaultTimeout(25000);page.on('pageerror',e=>errors.push(e.message));page.on('request',req=>{if(req.url().endsWith('/rest/v1/rpc/cer_apply_changes'))batches.push(req.postDataJSON().p_commands.map(c=>c.kind));});
  await page.goto(process.env.QA_URL||'https://proyecto-cer.vercel.app');await page.getByLabel(/Correo electrónico/).fill(email);await page.getByLabel(/^Contraseña/).fill(password);await page.getByRole('button',{name:'Ingresar',exact:true}).click();await page.getByRole('heading',{name:'Módulos de control'}).waitFor();
  const result=await moduleLifecycleFlow(page,{width:viewport.width,name:name+' '+viewport.width,assignee:name,screenshotPrefix:'output/playwright/module-lifecycle/live'});
  assert.equal(batches.filter(b=>b.includes('module')).length,2);for(const b of batches.filter(b=>b.includes('module')))assert.deepEqual(b,['module']);assert.deepEqual(batches.find(b=>b.includes('archive-module')),['archive-module']);assert.deepEqual(errors,[]);report.browser.push({...result,correctCommands:true,consoleErrors:0});await context.close();console.log('PASS browser',viewport.width);
 }
 const preserved=sql("select md5(coalesce(string_agg(to_jsonb(r)::text,'' order by r.id),'')) fingerprint from cer_records r")[0].fingerprint;assert.equal(preserved,report.before.recordFingerprint);report.result='PASS';
}catch(e){report.result='FAIL';report.error=e.message;process.exitCode=1;console.error(e.message);}
finally{
 await browser?.close();await client.auth.signOut().catch(()=>{});
 try{
  if(account){const names=[1440,390].flatMap(w=>[' origen',' destino'].map(s=>`'${name} ${w}${s}'`)).join(',');
   sql(`begin;create temp table qa_modules_cleanup as select m.id from cer_modules m where m.definition->>'name' in (${names}) and exists(select 1 from cer_audit_events a where a.entity_id=m.id and a.actor_id='${account}' and a.action='module.saved');delete from cer_private.control_executions where actor_id='${account}';delete from cer_attachments where record_id in (select id from cer_records where module in (select id from qa_modules_cleanup) and user_id='${account}');delete from cer_records where module in (select id from qa_modules_cleanup) and user_id='${account}';delete from cer_tasks where module in (select id from qa_modules_cleanup);delete from cer_forms where module in (select id from qa_modules_cleanup);delete from cer_audit_events where actor_id='${account}';delete from cer_modules where id in (select id from qa_modules_cleanup);delete from cer_private.operations where actor_id='${account}';delete from cer_profiles where id='${account}';commit;`);
   assert.ifError((await infra.auth.admin.deleteUser(account)).error);
  }
  report.after=snapshot();assert.deepEqual(report.after,report.before);report.fixturesCleaned=true;report.existingModulesUnchanged=true;
 }catch(e){report.result='FAIL';report.cleanupError=e.message;process.exitCode=1;}
 writeFileSync('docs/evidence/module-lifecycle-live-2026-12-28.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}
