'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {start,gate}=require('../src/server');
const {LIMIT}=require('../src/http-boundary');

async function withServer(fn){
  gate.reset();
  const server=start(0);await new Promise(r=>server.once('listening',r));
  try{await fn('http://127.0.0.1:'+server.address().port,server.address().port);}
  finally{await new Promise((r,j)=>server.close(err=>err?j(err):r()));gate.reset();}
}
const headers={'Content-Type':'application/json','x-demo-actor':'demo-operator'};
function raw(port,path,headers={},chunks=[],method='GET'){
  return new Promise((resolve,reject)=>{
    const req=http.request({hostname:'127.0.0.1',port,path,headers,method},res=>{
      const data=[];res.on('data',c=>data.push(c));res.on('end',()=>resolve({status:res.statusCode,body:Buffer.concat(data).toString(),headers:res.headers}));
    });req.on('error',reject);for(const c of chunks)req.write(c);req.end();
  });
}
test('Host, Origin and Fetch Metadata restrict browser traffic to the local origin',async()=>{
  await withServer(async(base,port)=>{
    for(const host of ['example.invalid','127.0.0.1:1','localhost.example.invalid:'+port]){
      const response=await raw(port,'/api/state',{Host:host});assert.equal(response.status,403,host);
    }
    for(const origin of ['https://example.invalid','null','http://localhost:'+port]){
      const response=await raw(port,'/api/demo/reset',{...headers,Origin:origin},['{}'],'POST');assert.equal(response.status,403,origin);
    }
    for(const site of ['cross-site','same-site'])assert.equal((await raw(port,'/api/state',{'Sec-Fetch-Site':site})).status,403);
    assert.equal((await raw(port,'/api/state',{Origin:base,'Sec-Fetch-Site':'same-origin'})).status,200);
    assert.equal((await raw(port,'/api/state',{Host:'localhost:'+port})).status,200);
    assert.equal((await raw(port,'/api/state?personal=discarded')).status,400);
    assert.equal(gate.db.receipts.length,0);
  });
});
test('invalid content types, objects, unexpected fields and types fail closed without state changes',async()=>{
  await withServer(async(base)=>{
    const post=(path,body,h=headers)=>fetch(base+path,{method:'POST',headers:h,body});
    for(const body of ['null','[]','"text"','{bad','{}','{"scenario":[]}', '{"scenario":"allow","personal":"do not accept"}']){
      const res=await post('/api/demo/run',body);assert.equal(res.status,400,body);
    }
    assert.equal((await post('/api/demo/run','{"scenario":"allow"}',{'Content-Type':'text/plain','x-demo-actor':'demo-operator'})).status,415);
    assert.equal((await post('/api/demo/run','{"scenario":"allow"}',{...headers,'Content-Encoding':'gzip'})).status,415);
    assert.equal((await post('/api/access/authorize','{"requestId":"R-001","grantToken":{}}',{'Content-Type':'application/json','x-demo-actor':'researcher-1'})).status,400);
    assert.equal((await post('/api/demo/reset','{"extra":"no"}')).status,400);
    assert.equal(gate.db.receipts.length,0);
  });
});
test('request body limit counts bytes and rejects oversized Content-Length and chunked payloads',async()=>{
  await withServer(async(base,port)=>{
    const body=JSON.stringify({scenario:'allow',extra:'é'.repeat(LIMIT/2)});
    assert.ok(Buffer.byteLength(body)>LIMIT);
    const response=await fetch(base+'/api/demo/run',{method:'POST',headers,body});assert.equal(response.status,413);
    const chunk=Buffer.from('a'.repeat(LIMIT+1));
    const rawResponse=await raw(port,'/api/demo/run',{...headers,'Transfer-Encoding':'chunked'},[chunk.subarray(0,8192),chunk.subarray(8192)],'POST');
    assert.equal(rawResponse.status,413);assert.equal(gate.db.receipts.length,0);
  });
});
test('legacy mutable lab has a bounded event budget and can be explicitly reset',async()=>{
  await withServer(async(base)=>{
    for(let i=0;i<500;i++)gate.receipt('R-001','SYNTHETIC_TEST',['SIMULATION_ONLY']);
    const out=await fetch(base+'/api/requests/R-001/evaluate',{method:'POST',headers:{'x-demo-actor':'researcher-1'}});
    assert.equal(out.status,429);assert.equal(gate.db.receipts.length,500);
    const reset=await fetch(base+'/api/demo/reset',{method:'POST',headers});
    assert.equal(reset.status,200);assert.equal(gate.db.receipts.length,0);
  });
});
test('governance routes enforce actor and JSON schema, preserve legacy state and serve guarded assets',async()=>{
  await withServer(async(base)=>{
    const before=gate.state();
    const post=(body,h=headers)=>fetch(base+'/api/demo/governance',{method:'POST',headers:h,body:JSON.stringify(body)});
    assert.equal((await post({scenario:'conflict'},{'Content-Type':'application/json'})).status,403);
    assert.equal((await post({scenario:'conflict',name:'no'})).status,400);
    for(const scenario of ['conflict','appeal-pending','appeal-reviewed','appeal-refusal','benefit-dispute']){
      const res=await post({scenario});assert.equal(res.status,200);assert.equal((await res.json()).publicChainValid,true);
    }
    assert.deepEqual(gate.state(),before);
    for(const path of ['/governance.html','/governance.js']){
      const r=await fetch(base+path);assert.equal(r.status,200);assert.equal(r.headers.get('cross-origin-resource-policy'),'same-origin');assert.match(r.headers.get('permissions-policy'),/microphone=\(\)/);
    }
    assert.equal((await fetch(base+'/src/governance.js')).status,404);
  });
});
