'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {simulateJourney,CHOICES}=require('../src/journey');
const {CommonsGate}=require('../src/engine');
const {start}=require('../src/server');
const approved={consent:'GRANTED',reviewer1:'APPROVE',reviewer2:'APPROVE',steward:'APPROVED',benefitPlan:'PLAIN_LANGUAGE_SUMMARY',evidence:'NONE'};
const run=changes=>simulateJourney({...approved,...changes});

test('v0.3 journey starts undecided and fails closed at every missing requirement',()=>{
  const pending=run({consent:'PENDING',reviewer1:'PENDING',reviewer2:'PENDING',steward:'PENDING',benefitPlan:'NONE'});
  assert.equal(pending.initialDecision,'DENIED');
  assert.equal(pending.accessBefore,'NOT_ATTEMPTED');
  for(const reason of ['DENIED_COMMUNITY_QUORUM','DENIED_INDIVIDUAL_PERMISSION','DENIED_STEWARD_REVIEW','DENIED_BENEFIT_PLAN'])assert.ok(pending.reasonCodes.includes(reason));
  for(const [key,value,reason] of [
    ['consent','PENDING','DENIED_INDIVIDUAL_PERMISSION'],['consent','DECLINED','DENIED_INDIVIDUAL_PERMISSION'],
    ['reviewer1','PENDING','DENIED_COMMUNITY_QUORUM'],['reviewer2','PENDING','DENIED_COMMUNITY_QUORUM'],
    ['reviewer1','REJECT','DENIED_COMMUNITY_VETO'],['reviewer2','REJECT','DENIED_COMMUNITY_VETO'],
    ['steward','PENDING','DENIED_STEWARD_REVIEW'],['steward','REJECTED','DENIED_STEWARD_REVIEW'],
    ['benefitPlan','NONE','DENIED_BENEFIT_PLAN']
  ]){
    const result=run({[key]:value});assert.equal(result.initialDecision,'DENIED',key+value);
    assert.ok(result.reasonCodes.includes(reason));assert.equal(result.accessBefore,'NOT_ATTEMPTED');
  }
});

test('every valid choice combination enforces individual, collective, steward and benefit gates',()=>{
  const keys=Object.keys(CHOICES);
  const combinations=keys.reduce((rows,key)=>rows.flatMap(row=>CHOICES[key].map(value=>({...row,[key]:value}))),[{}]);
  for(const input of combinations){
    const result=simulateJourney(input);
    const expected=['GRANTED','WITHDRAW_AFTER_ACCESS'].includes(input.consent)&&input.reviewer1==='APPROVE'&&input.reviewer2==='APPROVE'&&input.steward==='APPROVED'&&input.benefitPlan!=='NONE';
    assert.equal(result.initialDecision,expected?'APPROVED':'DENIED',JSON.stringify(input));
    assert.equal(result.accessBefore,expected?'ALLOWED':'NOT_ATTEMPTED');
    assert.equal(result.benefit.actualDeliveryVerified,false);
    assert.equal(result.receiptChainValid,true);
    if(!expected)assert.ok(!result.events.some(e=>e.decision.startsWith('BENEFIT_')));
    if(input.consent==='WITHDRAW_AFTER_ACCESS'){
      assert.equal(result.consentStatus,'WITHDRAWN');
      assert.equal(result.finalChecks.permissionPass,false);
      assert.equal(result.accessAfter,expected?'DENIED':'NOT_ATTEMPTED');
    }
  }
});

test('approval issues a scoped fictional result without exposing grant token or participant details',()=>{
  const result=run({});
  assert.equal(result.accessBefore,'ALLOWED');
  assert.equal(result.consentStatus,'GRANTED');
  assert.equal(result.benefit.status,'COMMITTED_NOT_DELIVERED');
  assert.ok(result.events.some(e=>e.decision==='BENEFIT_COMMITMENT_RECORDED'));
  const text=JSON.stringify(result);
  for(const s of ['grantToken','tokenHash','participantId','P-001','fictionalSampleSize'])assert.ok(!text.includes(s),s);
});

test('withdrawal blocks the same grant and keeps the fictional commitment visible',()=>{
  const result=run({consent:'WITHDRAW_AFTER_ACCESS',evidence:'ACKNOWLEDGED'});
  assert.equal(result.initialDecision,'APPROVED');
  assert.equal(result.accessBefore,'ALLOWED');
  assert.equal(result.accessAfter,'DENIED');
  assert.equal(result.laterReason,'DENIED_GRANT_REVOKED');
  assert.equal(result.affectedGrantCount,1);
  assert.equal(result.finalChecks.permissionPass,false);
  assert.equal(result.benefit.status,'SYNTHETIC_EVIDENCE_ACKNOWLEDGED');
  assert.equal(result.benefit.actualDeliveryVerified,false);
});

test('benefit evidence is explicitly simulated and cannot be advanced if access was denied',()=>{
  assert.equal(run({evidence:'SUBMITTED'}).benefit.status,'SYNTHETIC_EVIDENCE_SUBMITTED');
  assert.equal(run({evidence:'ACKNOWLEDGED'}).benefit.status,'SYNTHETIC_EVIDENCE_ACKNOWLEDGED');
  const result=run({consent:'DECLINED',evidence:'ACKNOWLEDGED'});
  assert.equal(result.benefit.status,'PROPOSED_NOT_APPROVED');
  assert.ok(!result.events.some(e=>e.decision.startsWith('BENEFIT_')));
});

test('strict input validation rejects unknown keys, missing choices, arrays and forged values',()=>{
  for(const bad of [null,[],{}, {...approved,name:'fictional'}, {...approved,consent:'YES'}, {...approved,benefitPlan:{}}, {...approved,reviewer1:null}, {...approved,evidence:['NONE']}]){
    assert.throws(()=>simulateJourney(bad),{code:'INVALID_JOURNEY_CHOICES',status:400});
  }
});

test('only the corresponding participant can decide and their refusal cannot be overwritten',()=>{
  const engine=new CommonsGate();
  const consent=engine.db.consents[0];consent.status='PENDING';
  assert.throws(()=>engine.recordConsentDecision('river-reviewer-1',consent.id,'GRANTED'),{code:'DENIED_ROLE'});
  assert.throws(()=>engine.recordConsentDecision('participant-P-002',consent.id,'GRANTED'),{code:'DENIED_ROLE'});
  engine.recordConsentDecision('participant-P-001',consent.id,'DECLINED');
  assert.throws(()=>engine.recordConsentDecision('participant-P-001',consent.id,'GRANTED'),{code:'CONSENT_ALREADY_DECIDED'});
  assert.throws(()=>engine.withdrawConsent('participant-P-001',consent.id),{code:'NO_PERMISSION_TO_WITHDRAW'});
  assert.equal(consent.status,'DECLINED');
});

test('changing benefit terms invalidates earlier reviewer and steward approvals and existing grant',()=>{
  const engine=new CommonsGate();
  const req=engine.getRequest('R-001');
  req.benefitPlanRequired=true;req.benefitPlan={id:'SUMMARY'};
  engine.addReview('river-reviewer-1',req.id,'APPROVE');
  engine.addReview('river-reviewer-2',req.id,'APPROVE');
  engine.setStewardCheck('river-steward',req.id,'APPROVED');
  const decision=engine.evaluate('researcher-1',req.id);
  assert.equal(decision.status,'APPROVED');
  req.benefitPlan={id:'WORKSHOP'};
  const checks=engine.checks(req);
  assert.equal(checks.communityPass,false);
  assert.equal(checks.stewardPass,false);
  assert.equal(engine.access('researcher-1',req.id,decision.grantToken).reasonCode,'DENIED_TERMS_CHANGED');
  assert.equal(engine.evaluate('researcher-1',req.id).status,'DENIED');
});

test('v0.3 server refuses accidental non-loopback binding',()=>{
  assert.throws(()=>start(0,'0.0.0.0'),/127\.0\.0\.1/);
});

test('journey HTTP endpoint validates role, media type and choices; replays never mutate legacy lab state',async()=>{
  const server=start(0);
  await new Promise(resolve=>server.once('listening',resolve));
  try{
    const base='http://127.0.0.1:'+server.address().port;
    const before=await (await fetch(base+'/api/state')).json();
    const post=(payload,headers={})=>fetch(base+'/api/demo/journey',{method:'POST',headers,body:JSON.stringify(payload)});
    assert.equal((await post(approved,{'Content-Type':'application/json'})).status,403);
    assert.equal((await post(approved,{'x-demo-actor':'demo-operator'})).status,415);
    const headers={'Content-Type':'application/json','x-demo-actor':'demo-operator'};
    assert.equal((await post({...approved,personalDetails:'not allowed'},headers)).status,400);
    const outputs=await Promise.all([post(approved,headers),post({...approved,consent:'DECLINED'},headers)]);
    assert.deepEqual(await Promise.all(outputs.map(async r=>{assert.equal(r.status,200);return (await r.json()).initialDecision;})),['APPROVED','DENIED']);
    assert.deepEqual(await (await fetch(base+'/api/state')).json(),before);
    for(const path of ['/journey.html','/journey.css','/journey-copy.js','/journey.js']){
      const res=await fetch(base+path);assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');
      assert.match(res.headers.get('content-security-policy'),/script-src 'self'/);
    }
    assert.equal((await fetch(base+'/src/journey.js')).status,404);
  }finally{await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
});
