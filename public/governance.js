'use strict';
const form=document.getElementById('governance-form');
const run=document.getElementById('run');
const status=document.getElementById('status');
const outcome=document.getElementById('outcome');
const empty=document.getElementById('empty');
let revision=0,pending=null;
const readable=value=>String(value).replaceAll('_',' ').toLowerCase();
function invalidate(message=''){
  revision++;if(pending)pending.abort();pending=null;run.disabled=false;
  outcome.hidden=true;empty.hidden=false;status.textContent=message;
}
function render(data){
  const head=document.getElementById('headline');
  head.textContent=data.accessAfter==='DENIED'?'Future access blocked':data.revised?.status==='APPROVED'?'Revised request approved':'Access denied';
  head.className=data.accessAfter==='DENIED'?'revoked':data.revised?.status==='APPROVED'?'':'denied';
  const details=document.getElementById('details');details.replaceChildren();
  const row=(name,value)=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;details.append(dt,dd);};
  row('Original decision',readable(data.initial.status)+' — '+data.initial.reasonCodes.map(readable).join(', '));
  if(data.revised)row('Revised decision',readable(data.revised.status)+' — '+data.revised.reasonCodes.map(readable).join(', '));
  if(data.originalRecheck)row('Original request after appeal',readable(data.originalRecheck.status)+' — '+data.originalRecheck.reasonCodes.map(readable).join(', '));
  row('Access before later safeguards',readable(data.accessBefore));
  if(data.accessAfter!=='NOT_ATTEMPTED')row('Later access',readable(data.accessAfter)+' — '+readable(data.laterReason));
  if(data.appeal!=='NOT_REQUESTED')row('Appeal status',readable(data.appeal));
  row('Benefit status',readable(data.benefit.status)+'; no actual delivery verified');
  const events=document.getElementById('events');events.replaceChildren();
  for(const event of data.audit.events){
    const li=document.createElement('li');li.textContent=event.request+': '+readable(event.decision)+' — '+event.reasonCodes.map(readable).join(', ');events.append(li);
  }
  document.getElementById('integrity').textContent=data.internalChainValid&&data.publicChainValid?'Both in-memory chains verify. '+data.audit.count+' projected events.':'Chain verification failed.';
  empty.hidden=true;outcome.hidden=false;head.focus();
}
form.addEventListener('change',()=>invalidate('Selection changed. Run the new scenario.'));
form.addEventListener('reset',()=>invalidate());
form.addEventListener('submit',async event=>{
  event.preventDefault();invalidate();const current=revision;
  const controller=new AbortController();pending=controller;run.disabled=true;status.textContent='Evaluating fictional choices…';
  try{
    const res=await fetch('/api/demo/governance',{method:'POST',headers:{'Content-Type':'application/json','x-demo-actor':'demo-operator'},body:JSON.stringify(Object.fromEntries(new FormData(form))),signal:controller.signal});
    if(!res.ok)throw new Error('Request failed');
    const data=await res.json();
    if(current===revision){render(data);status.textContent='Result ready.';}
  }catch{if(current===revision)status.textContent='Could not run the local scenario. Check the server and try again.';}
  finally{if(current===revision){run.disabled=false;pending=null;}}
});
