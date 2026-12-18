'use strict';
const {failure}=require('./engine');
const LIMIT=16384;
function checkLocalRequest(req){
  const port=req.socket.localPort;
  const allowed=new Set(['127.0.0.1:'+port,'localhost:'+port]);
  if(port===80){allowed.add('127.0.0.1');allowed.add('localhost');}
  if(!allowed.has(req.headers.host))throw failure('INVALID_LOCAL_HOST',403);
  if(req.headers.origin!==undefined&&req.headers.origin!=='http://'+req.headers.host)throw failure('CROSS_ORIGIN_BLOCKED',403);
  if(req.headers['sec-fetch-site']!==undefined&&!['same-origin','none'].includes(req.headers['sec-fetch-site']))throw failure('CROSS_ORIGIN_BLOCKED',403);
}
async function readJson(req,optional=false){
  const type=req.headers['content-type'];
  if(type!==undefined&&!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(type))throw failure('JSON_REQUIRED',415);
  if(req.headers['content-encoding']!==undefined&&req.headers['content-encoding']!=='identity')throw failure('ENCODING_UNSUPPORTED',415);
  const length=req.headers['content-length'];
  if(length!==undefined&&Number(length)>LIMIT)throw failure('BODY_TOO_LARGE',413);
  const chunks=[];let bytes=0;
  // Drain the bounded request or close after an over-limit body. No unbounded buffering.
  for await(const chunk of req.iterator({destroyOnReturn:false})){
    bytes+=chunk.length;
    if(bytes>LIMIT)throw failure('BODY_TOO_LARGE',413);
    chunks.push(chunk);
  }
  if(bytes===0&&optional)return {};
  if(type===undefined)throw failure('JSON_REQUIRED',415);
  let body;
  try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}catch{throw failure('INVALID_JSON',400);}
  if(!body||Array.isArray(body)||typeof body!=='object')throw failure('INVALID_JSON_OBJECT',400);
  return body;
}
function exactFields(body,required=[],optional=[]){
  if(required.some(key=>!Object.hasOwn(body,key))||Object.keys(body).some(key=>![...required,...optional].includes(key)))throw failure('INVALID_FIELDS',400);
  return body;
}
function textFields(body,fields){
  for(const key of fields)if(Object.hasOwn(body,key)&&(typeof body[key]!=='string'||body[key].length>256))throw failure('INVALID_FIELD_TYPE',400);
  return body;
}
module.exports={checkLocalRequest,readJson,exactFields,textFields,LIMIT};
