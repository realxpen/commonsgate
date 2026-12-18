'use strict';
const { CommonsGate, failure } = require('./engine');

const CHOICES = Object.freeze({
  consent: Object.freeze(['PENDING','GRANTED','DECLINED','WITHDRAW_AFTER_ACCESS']),
  reviewer1: Object.freeze(['PENDING','APPROVE','REJECT']),
  reviewer2: Object.freeze(['PENDING','APPROVE','REJECT']),
  steward: Object.freeze(['PENDING','APPROVED','REJECTED']),
  benefitPlan: Object.freeze(['NONE','PLAIN_LANGUAGE_SUMMARY','COMMUNITY_WORKSHOP']),
  evidence: Object.freeze(['NONE','SUBMITTED','ACKNOWLEDGED'])
});

const PLAN = Object.freeze({
  PLAIN_LANGUAGE_SUMMARY: Object.freeze({id:'PLAIN_LANGUAGE_SUMMARY',description:'Return a plain-language fictional group findings summary',responsible:'Fictional research team',reviewedBy:'Fictional community representatives'}),
  COMMUNITY_WORKSHOP: Object.freeze({id:'COMMUNITY_WORKSHOP',description:'Provide a fictional community discussion of group findings',responsible:'Fictional research team',reviewedBy:'Fictional community representatives'})
});

function validateChoices(input){
  if(!input||typeof input!=='object'||Array.isArray(input)||
      Object.keys(input).length!==Object.keys(CHOICES).length||
      Object.keys(input).some(k=>!Object.hasOwn(CHOICES,k))||
      Object.entries(CHOICES).some(([k,values])=>!Object.hasOwn(input,k)||!values.includes(input[k]))){
    throw failure('INVALID_JOURNEY_CHOICES',400);
  }
  return Object.fromEntries(Object.keys(CHOICES).map(k=>[k,input[k]]));
}

// Each replay owns a fresh engine; no changes to the original lab's shared state.
// The browser cannot provide identifiers, free text, terms, real data or tokens.
function simulateJourney(input){
  const choices=validateChoices(input);
  const engine=new CommonsGate();
  const requestId='R-001', participant='participant-P-001', consentId='CN-D-001-P-001';
  const req=engine.getRequest(requestId);
  req.benefitPlanRequired=true;
  req.benefitPlan=choices.benefitPlan==='NONE'?null:structuredClone(PLAN[choices.benefitPlan]);
  const consent=engine.db.consents.find(c=>c.id===consentId);
  // Seven fictional permissions are preconfigured; this participant starts undecided.
  consent.status='PENDING';
  const choice=choices.consent==='WITHDRAW_AFTER_ACCESS'?'GRANTED':choices.consent;
  if(choice!=='PENDING')engine.recordConsentDecision(participant,consentId,choice);
  for(const [actor,vote] of [['river-reviewer-1',choices.reviewer1],['river-reviewer-2',choices.reviewer2]]){
    if(vote!=='PENDING')engine.addReview(actor,requestId,vote);
  }
  if(choices.steward!=='PENDING')engine.setStewardCheck('river-steward',requestId,choices.steward);

  const decision=engine.evaluate('researcher-1',requestId);
  let before=null, after=null, withdrawal=null;
  if(decision.status==='APPROVED'){
    before=engine.access('researcher-1',requestId,decision.grantToken);
  }
  // Withdrawal is still recorded if approval/access was blocked. It cannot be
  // made contingent on community permission or on receiving a benefit.
  if(choices.consent==='WITHDRAW_AFTER_ACCESS'){
    withdrawal=engine.withdrawConsent(participant,consentId);
    if(before?.status==='ALLOWED')after=engine.access('researcher-1',requestId,decision.grantToken);
  }
  const accessed=before?.status==='ALLOWED';
  const benefitStatus=!req.benefitPlan?'NO_PLAN':!accessed?'PROPOSED_NOT_APPROVED':
    choices.evidence==='ACKNOWLEDGED'?'SYNTHETIC_EVIDENCE_ACKNOWLEDGED':
    choices.evidence==='SUBMITTED'?'SYNTHETIC_EVIDENCE_SUBMITTED':'COMMITTED_NOT_DELIVERED';
  if(accessed){
    engine.receipt(requestId,'BENEFIT_COMMITMENT_RECORDED',['SIMULATION_ONLY'],{planId:req.benefitPlan.id});
    if(choices.evidence!=='NONE'){
      engine.receipt(requestId,'BENEFIT_SAMPLE_EVIDENCE_SUBMITTED',['SIMULATION_ONLY'],{planId:req.benefitPlan.id});
      if(choices.evidence==='ACKNOWLEDGED')engine.receipt(requestId,'BENEFIT_SAMPLE_EVIDENCE_ACKNOWLEDGED',['SIMULATION_ONLY'],{planId:req.benefitPlan.id});
    }
  }
  return {
    isSynthetic:true,
    request:{id:requestId,purpose:req.purpose,commercialUse:false,modelTraining:false},
    initialDecision:decision.status,
    reasonCodes:decision.reasonCodes,
    checks:decision.checks,
    finalChecks:engine.checks(req),
    consentStatus:consent.status,
    accessBefore:before?.status??'NOT_ATTEMPTED',
    accessAfter:after?.status??'NOT_ATTEMPTED',
    laterReason:after?.reasonCode??null,
    affectedGrantCount:withdrawal?.affectedGrantCount??0,
    benefit:{plan:req.benefitPlan, status:benefitStatus, actualDeliveryVerified:false},
    receiptChainValid:engine.verifyReceipts(),
    events:engine.db.receipts.map(r=>({seq:r.seq,decision:r.decision,reasonCodes:r.reasonCodes}))
  };
}
module.exports={simulateJourney,CHOICES};
