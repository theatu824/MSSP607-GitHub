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
const el=id=>document.getElementById(id), say=t=>el('state').textContent=t;
let batch,stop=false,busy=false;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function snapshot(){const {records,...meta}=batch;return {...meta,collected:new Date().toISOString(),data:[...records.values()]}}
async function checkpoint(){
 el('progress').textContent='范围内去重后 '+batch.records.size+' 条 · '+batch.log.length+' 轮\n'+batch.runs.slice(-10).reverse().map(r=>r.label+' '+r.query+' · '+r.round+' 轮 · 见到 '+r.unique_seen+ ' 个 ID · 窗内 '+Object.values(r.audit).filter(x=>x.status==='inside').length+' · '+r.reason).join('\n');
 await chrome.storage.local.set({batch5:snapshot()});
}
async function save(){
 if(!batch)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}));
 try{
 const name='threads-v5-'+Date.now()+'.json';
 const id=await chrome.downloads.download({url,filename:name});
 el('download').textContent='已请求下载 '+name+'，含数据和日志';
 const check=async()=>{const [d]=await chrome.downloads.search({id});if(d?.state==='in_progress')return setTimeout(check,1200);
 el('download').textContent=d?.state==='complete'?'已下载 '+name:'下载未完成，请重新导出';URL.revokeObjectURL(url)};
 setTimeout(check,1200);
 }catch(e){URL.revokeObjectURL(url);el('download').textContent='下载失败 '+e.message}
}
function scrollPage(){
 const t=document.querySelector('a[href*="/post/"] time[datetime]');
 let p=t?.parentElement;
 while(p&&!(p.scrollHeight>p.clientHeight+10&&/auto|scroll/.test(getComputedStyle(p).overflowY)))p=p.parentElement;
 const target=p||document.scrollingElement;
 const top=target.scrollTop,height=target.scrollHeight;
 const loading=!!document.querySelector('[role=progressbar],[aria-busy=true]');
 const empty=/No results found|No results for|We couldn't find any results/i.test(document.body.innerText);
 const blocked=/Please wait a few minutes before you try again|Try again later|Log in to see more/i.test(document.body.innerText);
 target.scrollBy(0,Math.round((target===document.scrollingElement?innerHeight:target.clientHeight)*.75));
 return {top,height,bottom:top+target.clientHeight>=height-4,loading,empty,blocked};
}
function plan(queries,from,to){
 const group=q=>['Jacky Liang','梁杰财','梁傑財','梁杰才'].includes(q)?'Liang':['Shao Ling Huang','Shaoling Huang','黄少灵','黃少靈'].includes(q)?'Huang':'Topic';
 const tasks=[];
 for(const kind of ['Liang','Huang','Topic'])for(const win of windowsFor(from,to))for(const query of queries)
 if(group(query)===kind)tasks.push({...win,query,group:kind});
 return tasks;
}
async function search(tabId,run){
 const seen=new Set(Object.values(run.audit).map(x=>x.id));
 await chrome.tabs.update(tabId,{url:run.url,active:true});
 run.partialAtStart=Date.now()<run.end;
 let ready=false;
 for(let i=0;i<45&&!stop;i++){
 await wait(1000);
 const t=await chrome.tabs.get(tabId);
 if(t.status==='complete'&&t.url&&new URL(t.url).searchParams.get('q')?.trim()===run.query){ready=true;break}
 }
 if(stop)return '手动停止';
 if(!ready)throw Error('搜索页未就绪，请核对登录状态和网址');
 const execute=async func=>(await chrome.scripting.executeScript({target:{tabId},func}))[0].result;
 while(!stop){
 const t=await chrome.tabs.get(tabId),u=new URL(t.url);
 if(!['/search','/search/'].includes(u.pathname)||Number(u.searchParams.get('lookback_min_unixtime'))!==run.start/1000||Number(u.searchParams.get('lookback_max_unixtime'))!==run.end/1000||u.searchParams.get('q')?.trim()!==run.query||u.searchParams.get('filter')!=='recent')throw Error('搜索词或排序变化，请检查页面');
 const rows=await execute(extract);
 if((await chrome.tabs.get(tabId)).url!==t.url)throw Error('采集时页面改变');
 const event=ingest(batch,run,rows,seen);
 const state=await execute(scrollPage);
 Object.assign(event,state);
 if(state.blocked)throw Error('页面提示限制，已暂停，请稍后继续');
 if(state.empty&&!rows.length&&run.idle>=3)return '页面显示无结果';
 if(state.bottom&&!state.loading&&run.idle>=6&&seen.size)return '到底且多轮无新增';
 if(run.idle===4&&state.bottom&&!state.loading)await wait(2500);
 await checkpoint();
 if(run.idle>=batch.idleLimit){
 if(!seen.size) return '0 条，可能无结果或页面未识别，请核对';
 return '连续无新 ID，无法保证完整';
 }
 
 await wait(state.loading?4500:event.new_ids?3000:3500);
 }
 return '手动停止';
}
function lock(b){busy=b;el('resume').disabled=b||!batch||batch.next>=batch.tasks.length;for(const id of ['start','words','from','to','idle'])el(id).disabled=b;el('stop').disabled=!b}
el('stop').onclick=()=>{stop=true;say('正在停止…')};
el('save').onclick=save;
el('start').onclick=()=>launch(false).catch(e=>{say(String(e));lock(false)});
el('resume').onclick=()=>launch(true);
async function launch(resume){
 if(busy)return;
 const queries=[...new Set(el('words').value.split(/\n/).map(x=>x.trim()).filter(Boolean))],from=el('from').value,to=el('to').value,idleLimit=Number(el('idle').value);
 if(!queries.length||!from||!to||from>to||!Number.isInteger(idleLimit)||idleLimit<2)return say('请检查关键词、日期和等待轮数');
 if(!resume&&batch&&!confirm('开始新批次将覆盖上次缓存，确认已保存需要的快照？'))return;
 lock(true);stop=false;
 if(!resume)batch={next:0,tasks:plan(queries,from,to),source:'threads-v5',started:new Date().toISOString(),timezone:'America/New_York',from,to,queries,idleLimit,records:new Map(),log:[],runs:[],status:'运行中'};
 try{
 say('正在打开搜索页 '+batch.tasks.length);const {id}=await chrome.tabs.create({url:'https://www.threads.com/search'});
 batch.status='运行中';
 while(batch.next<batch.tasks.length){
 const win=batch.tasks[batch.next],query=win.query;
 if(stop)break;
 const url=new URL('https://www.threads.com/search');
 url.search=new URLSearchParams({q:query,filter:'recent',serp_type:'default',lookback_min_unixtime:String(win.start/1000),lookback_max_unixtime:String(win.end/1000),hl:'en'});
 const run={...win,audit:{},query,url:url.href,round:0,idle:0,unique_seen:0,reason:'采集中',started:new Date().toISOString()};
 batch.runs.push(run);say((batch.next+1)+' / '+batch.tasks.length+' · '+win.label+' · '+query);
 try{try{run.reason=await search(id,run)}catch(error){
 if(stop||error.message.includes('限制'))throw error;
 run.retry=error.message;await wait(3500);
 if(stop)break;
 run.idle=0;run.reason=await search(id,run)
 }}catch(e){run.reason=e.message;throw e}finally{run.ended=new Date().toISOString()}
 if(!stop)batch.next++;
 if(!stop&&(batch.next===1||batch.next%10===0)&&batch.next<batch.tasks.length)await save();
 await checkpoint();
 }
 batch.status=stop?'已手动停止':'队列已结束，请核对各词日志';
 }catch(e){batch.status='中断，保留已采数据 · '+e.message}
 finally{say(batch.status);try{await checkpoint()}catch(e){say('缓存失败 '+e.message)}await save();lock(false)}
};
lock(true);
chrome.storage.local.get('batch5').then(({batch5:b})=>{
 if(b){const fix=q=>q==='黄少玲'?'黄少灵':q==='黃少玲'?'黃少靈':q;
 if(!b.runs.some(r=>r.group==='Huang')){b.queries=b.queries.map(fix);b.tasks.forEach(t=>t.query=fix(t.query))}
 const {data,...meta}=b;batch={...meta,records:new Map(data.map(r=>[r.id,r]))};say('已恢复上次快照 · '+data.length+' 条，可重新导出')}
}).finally(()=>lock(false));
window.onbeforeunload=e=>{if(busy){e.preventDefault();e.returnValue=true}};
/*--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------*/