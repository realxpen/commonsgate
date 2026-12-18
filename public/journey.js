'use strict';
const form=document.getElementById('journey-form');
const language=document.getElementById('language');
const status=document.getElementById('status');
const run=document.getElementById('run');
const outcome=document.getElementById('outcome');
const empty=document.getElementById('empty');
const copyNodes=[...document.querySelectorAll('[data-copy]')];
const english=new Map(copyNodes.map(node=>[node.dataset.copy,node.textContent]));
let lang='en', lastResult=null, statusKey='', revision=0, pending=null;
const t=key=>journeyResults[lang][key]??journeyResults.en[key]??key;
function write(id,value){document.getElementById(id).textContent=value;}
function list(id,entries){
  const node=document.getElementById(id);
  node.replaceChildren();
  for(const entry of entries){
    const li=document.createElement('li');
    li.textContent=entry.text;
    if(entry.className)li.className=entry.className;
    node.append(li);
  }
}
function setStatus(key){statusKey=key;status.textContent=key?t(key):'';}
function render(result){
  empty.hidden=true;outcome.hidden=false;
  const revoked=result.accessAfter==='DENIED'&&result.consentStatus==='WITHDRAWN';
  const allowed=result.accessBefore==='ALLOWED';
  const decision=document.getElementById('decision');
  decision.textContent=t(revoked?'revoked':allowed?'approved':'denied');
  decision.className=revoked?'revoked':allowed?'':'denied';
  write('later',t(revoked?'revokedDetail':allowed?'allowedDetail':result.consentStatus==='WITHDRAWN'?'withdrawBlocked':'deniedDetail'));
  list('checks',['policyPass','communityPass','permissionPass','stewardPass','benefitPass'].map(k=>({
    text:t(k)+' — '+t(result.checks[k]?'pass':'fail'),className:result.checks[k]?'pass':'fail'
  })));
  list('reasons',[...result.reasonCodes,...(result.laterReason?[result.laterReason]:[])].map(code=>({text:t(code)})));
  write('consent-result',t(result.consentStatus));
  write('benefit-result',t(result.benefit.status));
  list('events',result.events.map(e=>({text:t(e.decision)+' — '+e.reasonCodes.map(t).join('; ')})));
  write('integrity',t(result.receiptChainValid?'valid':'invalid'));
}
function invalidate(key){
  revision++;
  if(pending)pending.abort();
  pending=null;run.disabled=false;lastResult=null;outcome.hidden=true;empty.hidden=false;setStatus(key);
}
language.addEventListener('change',()=>{
  lang=language.value==='yo'?'yo':'en';
  document.documentElement.lang=lang;
  for(const node of copyNodes){
    const key=node.dataset.copy;
    node.textContent=lang==='yo'?journeyYoruba[key]??english.get(key):english.get(key);
  }
  setStatus(statusKey);
  if(lastResult)render(lastResult);
});
form.addEventListener('change',()=>invalidate('changed'));
form.addEventListener('reset',()=>invalidate(''));
form.addEventListener('submit',async event=>{
  event.preventDefault();
  invalidate('');
  const current=revision;
  const controller=new AbortController();pending=controller;
  run.disabled=true;setStatus('checking');
  try{
    const response=await fetch('/api/demo/journey',{
      method:'POST',headers:{'Content-Type':'application/json','x-demo-actor':'demo-operator'},
      body:JSON.stringify(Object.fromEntries(new FormData(form))),signal:controller.signal
    });
    if(!response.ok)throw new Error('Journey failed');
    const result=await response.json();
    if(current!==revision)return;
    lastResult=result;render(result);setStatus('ready');
    document.getElementById('decision').focus();
  }catch(error){
    if(current===revision)setStatus('error');
  }finally{
    if(current===revision){run.disabled=false;pending=null;}
  }
});
