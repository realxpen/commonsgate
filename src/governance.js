'use strict';
const {CommonsGate,digest,failure}=require('./engine');

const SCENARIOS=Object.freeze(['conflict','appeal-pending','appeal-reviewed','appeal-refusal','benefit-dispute']);
const PLAN=Object.freeze({id:'PLAIN_LANGUAGE_SUMMARY',description:'Fictional plain-language group summary'});
const REVISED_PLAN=Object.freeze({id:'COMMUNITY_WORKSHOP',description:'Fictional community discussion of findings'});

// Projection deliberately omits actor IDs, timestamps, grant IDs, metadata,
// raw data and the private receipt hash. This is a separate public demo chain.
function projectAudit(receipts){
  let prevHash='GENESIS';
  const events=receipts.map((r,index)=>{
    const event={seq:index+1,request:r.requestId==='R-007'?'Revised request':r.requestId==='R-001'?'Original request':'Individual / policy',decision:r.decision,reasonCodes:[...r.reasonCodes],prevHash};
    const hash=digest(event);prevHash=hash;return {...event,hash};
  });
  return {count:events.length,head:prevHash,events};
}

function verifyPublicAudit(audit){
  if(!audit||!Array.isArray(audit.events)||audit.events.length!==audit.count)return false;
  let prevHash='GENESIS';
  for(let i=0;i<audit.events.length;i++){
    const item=audit.events[i];
    if(!item||typeof item!=='object'||Array.isArray(item))return false;
    const {hash,...event}=item;
    if(event.seq!==i+1||event.prevHash!==prevHash||digest(event)!==hash)return false;
    prevHash=hash;
  }
  return audit.head===prevHash;
}

function simulateGovernance(input){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==1||!Object.hasOwn(input,'scenario')||!SCENARIOS.includes(input.scenario))throw failure('INVALID_GOVERNANCE_SCENARIO',400);
  const engine=new CommonsGate();
  const {scenario}=input,original=engine.getRequest('R-001');
  original.benefitPlanRequired=true;original.benefitPlan=structuredClone(PLAN);
  const review=(id,second='APPROVE')=>{
    engine.addReview('river-reviewer-1',id,'APPROVE');
    engine.addReview('river-reviewer-2',id,second);
    engine.setStewardCheck('river-steward',id,'APPROVED');
  };
  const evaluate=id=>engine.evaluate('researcher-1',id);
  const summary=d=>({status:d.status,reasonCodes:d.reasonCodes});
  let initial, revised=null, originalRecheck=null, accessBefore='NOT_ATTEMPTED',accessAfter='NOT_ATTEMPTED',laterReason=null;
  let appeal='NOT_REQUESTED',benefit='PROPOSED_NOT_APPROVED';
  if(scenario==='conflict'){
    review(original.id);
    // Even a conflict disclosed after a vote must prevent further access.
    initial=evaluate(original.id);
    accessBefore=engine.access('researcher-1',original.id,initial.grantToken).status;
    engine.receipt(original.id,'BENEFIT_COMMITMENT_RECORDED',['SIMULATION_ONLY']);
    engine.declareConflict('river-reviewer-1',original.id);
    const later=engine.access('researcher-1',original.id,initial.grantToken);
    accessAfter=later.status;laterReason=later.reasonCode;
    benefit='COMMITTED_NOT_DELIVERED';
  }else if(scenario==='benefit-dispute'){
    review(original.id);initial=evaluate(original.id);
    accessBefore=engine.access('researcher-1',original.id,initial.grantToken).status;
    engine.receipt(original.id,'BENEFIT_COMMITMENT_RECORDED',['SIMULATION_ONLY']);
    engine.disputeBenefit('river-reviewer-2',original.id);
    const later=engine.access('researcher-1',original.id,initial.grantToken);
    accessAfter=later.status;laterReason=later.reasonCode;benefit='DISPUTED_NOT_VERIFIED';
  }else{
    if(scenario==='appeal-refusal'){
      const consent=engine.db.consents.find(c=>c.id==='CN-D-001-P-001');consent.status='PENDING';
      engine.recordConsentDecision('participant-P-001',consent.id,'DECLINED');
    }
    review(original.id,'REJECT');initial=evaluate(original.id);
    engine.receipt(original.id,'APPEAL_REQUESTED',['SIMULATION_ONLY']);
    const revision={...original,id:'R-007',state:'PENDING',benefitPlan:structuredClone(REVISED_PLAN)};
    engine.db.requests.push(revision);
    engine.receipt(revision.id,'REVISED_REQUEST_SUBMITTED',['FRESH_REVIEW_REQUIRED'],{originalId:original.id});
    if(scenario!=='appeal-pending')review(revision.id);
    revised=evaluate(revision.id);
    if(revised.status==='APPROVED'){
      accessBefore=engine.access('researcher-1',revision.id,revised.grantToken).status;
      benefit='COMMITTED_NOT_DELIVERED';appeal='REVISED_REQUEST_APPROVED';
    }else appeal=scenario==='appeal-pending'?'AWAITING_FRESH_REVIEW':'REVISED_REQUEST_DENIED';
    originalRecheck=summary(evaluate(original.id));
  }
  const audit=projectAudit(engine.db.receipts);
  return {isSynthetic:true,scenario,initial:summary(initial),revised:revised?summary(revised):null,originalRecheck,
    accessBefore,accessAfter,laterReason,appeal,benefit:{status:benefit,actualDeliveryVerified:false},
    audit,internalChainValid:engine.verifyReceipts(),publicChainValid:verifyPublicAudit(audit),
    privacy:'Only fixed synthetic decisions are returned; no participant details, identifiers of reviewers, grant tokens, or dataset contents.',
    limitation:'Replay only. No real appeal authority, benefit verification, community mandate, or durable audit storage.'};
}
module.exports={simulateGovernance,projectAudit,verifyPublicAudit,SCENARIOS};
