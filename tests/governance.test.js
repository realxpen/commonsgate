'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {CommonsGate}=require('../src/engine');
const {simulateGovernance,verifyPublicAudit,SCENARIOS}=require('../src/governance');
function prepare(g,id='R-001'){
  g.addReview('river-reviewer-1',id,'APPROVE');
  g.addReview('river-reviewer-2',id,'APPROVE');
  g.setStewardCheck('river-steward',id,'APPROVED');
}
test('declared reviewer conflict invalidates an already-issued grant and blocks further approval',()=>{
  const g=new CommonsGate();prepare(g);
  const grant=g.evaluate('researcher-1','R-001');
  assert.equal(g.access('researcher-1','R-001',grant.grantToken).status,'ALLOWED');
  assert.throws(()=>g.declareConflict('researcher-1','R-001'),{code:'DENIED_ROLE'});
  assert.throws(()=>g.declareConflict('hill-reviewer-1','R-001'),{code:'DENIED_ROLE'});
  g.declareConflict('river-reviewer-1','R-001');
  assert.throws(()=>g.declareConflict('river-reviewer-1','R-001'),{code:'DUPLICATE_CONFLICT'});
  assert.throws(()=>g.addReview('river-reviewer-1','R-001','APPROVE'),{code:'DENIED_REVIEWER_CONFLICT'});
  const out=g.access('researcher-1','R-001',grant.grantToken);
  assert.equal(out.reasonCode,'DENIED_REVIEWER_CONFLICT');
  assert.equal(g.evaluate('researcher-1','R-001').status,'DENIED');
  assert.equal(g.checks(g.getRequest('R-001')).approvalCount,1);
});
test('recusal cannot erase an earlier veto or silently permit access',()=>{
  const g=new CommonsGate();
  g.addReview('river-reviewer-1','R-001','REJECT');
  g.declareConflict('river-reviewer-1','R-001');
  g.addReview('river-reviewer-2','R-001','APPROVE');
  g.setStewardCheck('river-steward','R-001','APPROVED');
  const out=g.evaluate('researcher-1','R-001');
  assert.equal(out.status,'DENIED');
  assert.ok(out.reasonCodes.includes('DENIED_COMMUNITY_VETO'));
});
test('appeal requires new review and keeps original veto unchanged',()=>{
  const pending=simulateGovernance({scenario:'appeal-pending'});
  assert.equal(pending.initial.status,'DENIED');assert.equal(pending.revised.status,'DENIED');
  assert.ok(pending.revised.reasonCodes.includes('DENIED_COMMUNITY_QUORUM'));
  assert.equal(pending.originalRecheck.status,'DENIED');
  const approved=simulateGovernance({scenario:'appeal-reviewed'});
  assert.equal(approved.revised.status,'APPROVED');assert.equal(approved.accessBefore,'ALLOWED');
  assert.equal(approved.originalRecheck.status,'DENIED');
  assert.ok(approved.originalRecheck.reasonCodes.includes('DENIED_COMMUNITY_VETO'));
});
test('fresh review following appeal never overrides individual refusal',()=>{
  const out=simulateGovernance({scenario:'appeal-refusal'});
  assert.equal(out.initial.status,'DENIED');assert.equal(out.revised.status,'DENIED');
  assert.ok(out.revised.reasonCodes.includes('DENIED_INDIVIDUAL_PERMISSION'));
  assert.equal(out.accessBefore,'NOT_ATTEMPTED');
});
test('benefit dispute holds future access; no delivery is certified',()=>{
  const g=new CommonsGate(),req=g.getRequest('R-001');
  req.benefitPlanRequired=true;req.benefitPlan={id:'SUMMARY'};
  assert.throws(()=>g.disputeBenefit('researcher-1',req.id),{code:'DENIED_ROLE'});
  assert.throws(()=>g.disputeBenefit('river-reviewer-1',req.id),{code:'NO_BENEFIT_COMMITMENT'});
  prepare(g);const grant=g.evaluate('researcher-1',req.id);
  assert.equal(g.access('researcher-1',req.id,grant.grantToken).status,'ALLOWED');
  g.disputeBenefit('river-reviewer-2',req.id);
  assert.equal(g.access('researcher-1',req.id,grant.grantToken).reasonCode,'DENIED_BENEFIT_DISPUTE');
  assert.equal(g.evaluate('researcher-1',req.id).status,'DENIED');
  assert.throws(()=>g.disputeBenefit('river-reviewer-2',req.id),{code:'DUPLICATE_DISPUTE'});
  const out=simulateGovernance({scenario:'benefit-dispute'});
  assert.equal(out.benefit.status,'DISPUTED_NOT_VERIFIED');assert.equal(out.benefit.actualDeliveryVerified,false);
});
test('conflicted representative cannot independently dispute benefit',()=>{
  const g=new CommonsGate(),req=g.getRequest('R-001');req.benefitPlanRequired=true;req.benefitPlan={id:'SUMMARY'};
  prepare(g);const grant=g.evaluate('researcher-1',req.id);g.access('researcher-1',req.id,grant.grantToken);
  g.declareConflict('river-reviewer-2',req.id);
  assert.throws(()=>g.disputeBenefit('river-reviewer-2',req.id),{code:'DENIED_REVIEWER_CONFLICT'});
});
test('all governance projections are minimized, isolated and self-consistent',()=>{
  for(const scenario of SCENARIOS){
    const out=simulateGovernance({scenario});
    assert.equal(out.isSynthetic,true);assert.equal(out.internalChainValid,true);assert.equal(out.publicChainValid,true);
    assert.ok(verifyPublicAudit(out.audit));assert.equal(out.benefit.actualDeliveryVerified,false);
    const serialized=JSON.stringify(out);
    for(const key of ['participantId','P-001','reviewerId','river-reviewer','stewardId','tokenHash','grantToken','grantId','timestamp','aggregate','meta','D-001'])assert.ok(!serialized.includes('"'+key+'"')&&!serialized.includes(':'+JSON.stringify(key)),key);
    for(const event of out.audit.events)assert.deepEqual(Object.keys(event),['seq','request','decision','reasonCodes','prevHash','hash']);
  }
});
test('projected chain detects altered, reordered and truncated receipts with retained head/count',()=>{
  const audit=simulateGovernance({scenario:'benefit-dispute'}).audit;
  for(const mutate of [
    a=>a.events[0].decision='FORGED',
    a=>a.events.reverse(),
    a=>a.events.pop(),
    a=>a.head='bad',
    a=>a.events[0]=null
  ]){const copy=structuredClone(audit);mutate(copy);assert.equal(verifyPublicAudit(copy),false);}
  const g=new CommonsGate();prepare(g);g.evaluate('researcher-1','R-001');assert.equal(g.verifyReceipts(),true);g.db.receipts.pop();assert.equal(g.verifyReceipts(),false);
});
test('governance replay rejects arbitrary fields, unknown scenarios and malformed input',()=>{
  for(const input of [null,[],{}, {scenario:'fake'}, {scenario:'conflict',name:'not accepted'},{scenario:['conflict']}])assert.throws(()=>simulateGovernance(input),{code:'INVALID_GOVERNANCE_SCENARIO',status:400});
});
