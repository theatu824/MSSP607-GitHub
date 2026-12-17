function extract(){
 const rows=[];
 for(const t of document.querySelectorAll('time[datetime]')){
  const link=t.closest('a[href*="/post/"]'), box=t.closest('[data-pressable-container]');
  if(!link||!box||!box.getClientRects().length||box.closest('chillsheet-root'))continue;
  const id=link.pathname.match(/\/post\/([^/]+)/)?.[1];
  if(!id||box.querySelector('time[datetime]')!==t)continue;
  const text=[...box.querySelectorAll('span[dir="auto"]')].filter(s=>s.closest('[data-pressable-container]')===box&&!s.closest('a,time,[role=button],button')&&!s.parentElement.closest('span[dir="auto"]')).map(s=>s.innerText.trim()).filter(Boolean).join('\n');
  rows.push({id,text,permalink:link.origin+link.pathname,timestamp:t.dateTime,display:box.innerText});
 }
 return rows;
}
const ny=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
function ingest(batch,run,rows,seen){
 const event={time:new Date().toISOString(),window:run.start,query:run.query,round:++run.round,loaded:rows.length,new_ids:0,invalid:0,outside:0,added:0};
 for(const r of rows){
  if(!seen.has(r.id)){seen.add(r.id);event.new_ids++}
  const ms=Date.parse(r.timestamp);
  const valid=Number.isFinite(ms);
  const status=!valid?'invalid':ms<run.start?'early':ms>=run.end?'late':'inside';
  const key=r.id+'|'+r.timestamp;
  if(!Object.hasOwn(run.audit,key))run.audit[key]={id:r.id,timestamp:r.timestamp,status};
  if(!valid){event.invalid++;continue}
  const day=ny.format(ms);
  if(status!=="inside"){event.outside++;continue}
  const text=r.text.replace(/^\d+[smhdw](?:\n|$)/i,'').replace(/^(Translate|查看翻译|查看翻譯)$/gm,'').trim();
  const prior=batch.records.get(r.id);
  if(!prior)event.added++;
  const row=prior&&prior.text.length>=text.length?prior:{...r,text,day,raw_text:r.text};
  row.queries=[...new Set([...(prior?.queries||[]),run.query])];
  row.sampling_groups=[...new Set([...(prior?.sampling_groups||[]),run.group])];row.windows=[...new Set([...(prior?.windows||[]),run.start])];
  row.first_seen=prior?.first_seen||event.time;row.last_seen=event.time;
  row.needs_review=!row.text||/Replying to|…/.test(row.text);
  batch.records.set(r.id,row);
 }
 run.idle=event.new_ids?0:run.idle+1;
 run.unique_seen=seen.size;event.total=batch.records.size;batch.log.push(event);
 return event;
}

function windowsFor(from,to){
 const result=[];
 for(let day=from;day<=to;day=new Date(Date.parse(day)+86400000).toISOString().slice(0,10)){
  const bound=h=>{
   const base=Date.parse(day+'T00:00:00Z')+h*3600000;
   for(const offset of [4,5]){
    const ms=base+offset*3600000;
    if(Number(new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',hourCycle:'h23'}).format(ms))===h%24)return ms;
   }
   throw Error('纽约时区换算失败');
  };
  for(const h of [0,3,6,9,12,15,18,21])result.push({start:bound(h),end:bound(h+3),label:day+' '+h+'–'+(h+3)});
 }
 return result;
}

                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          