const el=id=>document.getElementById(id), say=t=>el('state').textContent=t;
let batch,stop=false,busy=false;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function snapshot(){const {records,...meta}=batch;return {...meta,collected:new Date().toISOString(),data:[...records.values()]}}
async function checkpoint(){
 el('progress').textContent='范围内去重后 '+batch.records.size+' 条 · '+batch.log.length+' 轮\n'+batch.runs.map(r=>r.query+' · '+r.round+' 轮 · 见到 '+r.unique_seen+' 个 ID · '+r.reason).join('\n');
 await chrome.storage.local.set({batch:snapshot()});
}
async function save(){
 if(!batch)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'}));
 try{
 const name='threads-study-'+Date.now()+'.json';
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
 target.scrollBy(0,Math.round((target===document.scrollingElement?innerHeight:target.clientHeight)*.8));
}
async function search(tabId,run){
 const seen=new Set();
 await chrome.tabs.update(tabId,{url:run.url,active:true});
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
 if(u.pathname!='/search'||u.searchParams.get('q')?.trim()!==run.query||u.searchParams.get('filter')!=='recent')throw Error('搜索词或排序变化，请检查页面');
 const rows=await execute(extract);
 ingest(batch,run,rows,seen);
 await checkpoint();
 if(run.idle>=batch.idleLimit){
 if(!seen.size) return '0 条，可能无结果或页面未识别，请核对';
 return '连续无新 ID，无法保证完整';
 }
 if(!stop)await execute(scrollPage);
 await wait(3000);
 }
 return '手动停止';
}
function lock(b){busy=b;for(const id of ['start','words','from','to','idle'])el(id).disabled=b;el('stop').disabled=!b}
el('stop').onclick=()=>{stop=true;say('正在停止…')};
el('save').onclick=save;
el('start').onclick=async()=>{
 if(busy)return;
 const queries=[...new Set(el('words').value.split(/\n/).map(x=>x.trim()).filter(Boolean))],from=el('from').value,to=el('to').value,idleLimit=Number(el('idle').value);
 if(!queries.length||!from||!to||from>to||!Number.isInteger(idleLimit)||idleLimit<2)return say('请检查关键词、日期和等待轮数');
 if(batch&&!confirm('开始新批次将覆盖上次缓存，确认已保存需要的快照？'))return;
 lock(true);stop=false;
 batch={source:'threads-v3',started:new Date().toISOString(),timezone:'America/New_York',from,to,queries,idleLimit,records:new Map(),log:[],runs:[],status:'运行中'};
 try{
 const {id}=await chrome.tabs.create({url:'about:blank'});
 for(const query of queries){
 if(stop)break;
 const url=new URL('https://www.threads.com/search');
 url.search=new URLSearchParams({q:query,filter:'recent',exact_match:'false',hl:'en'});
 const run={query,url:url.href,round:0,idle:0,unique_seen:0,reason:'采集中',started:new Date().toISOString()};
 batch.runs.push(run);say('搜索 '+query);
 try{run.reason=await search(id,run)}catch(e){run.reason=e.message;throw e}finally{run.ended=new Date().toISOString()}
 await checkpoint();
 }
 batch.status=stop?'已手动停止':'队列已结束，请核对各词日志';
 }catch(e){batch.status='中断，保留已采数据 · '+e.message}
 finally{say(batch.status);try{await checkpoint()}catch(e){say('缓存失败 '+e.message)}await save();lock(false)}
};
lock(true);
chrome.storage.local.get('batch').then(({batch:b})=>{
 if(b){const {data,...meta}=b;batch={...meta,records:new Map(data.map(r=>[r.id,r]))};say('已恢复上次快照 · '+data.length+' 条，可重新导出')}
}).finally(()=>lock(false));
window.onbeforeunload=e=>{if(busy){e.preventDefault();e.returnValue=true}};
