// Counts are derived from the actual COPY dump, not a second live query that
// could see a different transaction snapshot while the clinic is working.
export const recoveryTables={
 'public.cer_equipment':'equipment','public.cer_legacy_equipment':'equipment',
 'public.cer_forms':'forms','public.cer_modules':'modules','public.cer_tasks':'tasks',
 'public.cer_records':'records','public.cer_profiles':'profiles',
 'public.cer_audit_events':'audit','public.cer_attachments':'attachments',
 'public.cer_training':'training','auth.users':'authUsers',
};
export function dumpCounts(sql){
 const counts={};let table;const seen=new Set();
 for(const line of sql.split('\n')){
  if(line==='\\.'){table=undefined;continue;}
  if(table){counts[table]++;continue;}
  const match=/^COPY\s+([\w".]+)\s*\(.*\)\s+FROM stdin;$/.exec(line);
  const key=match&&recoveryTables[match[1].replaceAll('"','')];
  if(key){seen.add(match[1].replaceAll('"',''));table=key;counts[key]=0;}
 }
 if(['equipment','tasks','records','profiles','audit','attachments','training','authUsers'].some(key=>!(key in counts)) || (seen.has('public.cer_legacy_equipment') && (!('forms' in counts)||!('modules' in counts))))throw new Error('El dump no contiene todos los datos CER y Auth esperados.');
 return counts;
}
export function recoveryQuery(expectedCounts){
 const modern=Object.hasOwn(expectedCounts,'forms');
 const equipmentTable=modern?'cer_legacy_equipment':'cer_equipment';
 const equipmentColumn=modern?'legacy_equipment_id':'equipment_id';
 return `select json_build_object(
 'equipment',(select count(*) from public.${equipmentTable}),
 'tasks',(select count(*) from public.cer_tasks),
 'records',(select count(*) from public.cer_records),
 'profiles',(select count(*) from public.cer_profiles),
 'audit',(select count(*) from public.cer_audit_events),
 'attachments',(select count(*) from public.cer_attachments),
 'training',(select count(*) from public.cer_training),
 'authUsers',(select count(*) from auth.users),
 ${modern ? "'forms',(select count(*) from public.cer_forms),'modules',(select count(*) from public.cer_modules)," : ''}
 'orphan_records',(select count(*) from public.cer_records r left join public.${equipmentTable} e on e.id=r.${equipmentColumn} where r.${equipmentColumn} is not null and e.id is null),
 'orphan_authors',(select count(*) from public.cer_profiles p left join auth.users u on u.id=p.id where u.id is null),
 'orphan_tasks',(select count(*) from public.cer_tasks t left join public.${equipmentTable} e on e.id=t.${equipmentColumn} where t.${equipmentColumn} is not null and e.id is null)
 ${modern ? ", 'orphan_forms',(select count(*) from public.cer_records r left join public.cer_forms f on f.id=r.form_id and f.module=r.module where f.id is null)" : ''})`;
}
