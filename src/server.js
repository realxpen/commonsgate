'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const { CommonsGate,failure }=require('./engine');
const { simulateJourney }=require('./journey');
const { simulateGovernance }=require('./governance');
const {checkLocalRequest,readJson,exactFields,textFields}=require('./http-boundary');

const gate=new CommonsGate();
const root=path.resolve(__dirname,'..','public');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.ico':'image/x-icon'};
function send(res,status,body,contentType='application/json; charset=utf-8'){
  res.writeHead(status,{'Content-Type':contentType,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'"});
  res.end(Buffer.isBuffer(body)||typeof body==='string'?body:JSON.stringify(body));
}
function checkEventBudget(){if(gate.db.receipts.length>=500)throw failure('DEMO_EVENT_LIMIT',429);}
async function route(req,res){
  try{checkLocalRequest(req);}catch(e){return send(res,e.status||403,{error:e.code||'INVALID_LOCAL_REQUEST'});}
  if(!req.url.startsWith('/')||req.url.startsWith('//'))return send(res,400,{error:'INVALID_REQUEST_TARGET'});
  const url=new URL(req.url,'http://localhost');
  const pathname=url.pathname;
  const actor=req.headers['x-demo-actor']||'observer';
  if(pathname.startsWith('/api/')){
    try{
      if(url.search)return send(res,400,{error:'QUERY_NOT_ALLOWED'});

      if(req.method==='GET'&&pathname==='/api/health')return send(res,200,{ok:true,mode:'LOCAL_SYNTHETIC_DEMO',dataSource:'generated fixtures'});
      if(req.method==='GET'&&pathname==='/api/state')return send(res,200,gate.state());
      if(req.method==='GET'&&pathname==='/api/public/benefits')return send(res,200,gate.publicBenefits());
      if(req.method==='POST'&&pathname==='/api/demo/reset'){
        gate.requireActor(actor,['demo-operator']);exactFields(await readJson(req,true));return send(res,200,{status:'RESET',state:gate.reset()});
      }
      if(req.method==='POST'&&pathname==='/api/demo/run'){
        const body=textFields(exactFields(await readJson(req),['scenario']),['scenario']);return send(res,200,gate.runScenario(actor,body.scenario));
      }
      if(req.method==='POST'&&pathname==='/api/demo/journey'){
        gate.requireActor(actor,['demo-operator']);
        return send(res,200,simulateJourney(await readJson(req)));
      }
      if(req.method==='POST'&&pathname==='/api/demo/governance'){
        gate.requireActor(actor,['demo-operator']);return send(res,200,simulateGovernance(await readJson(req)));
      }
      const rev=pathname.match(/^\/api\/requests\/(R-\d{3})\/reviews$/);
      if(req.method==='POST'&&rev){const body=textFields(exactFields(await readJson(req),['vote']),['vote']);checkEventBudget();return send(res,200,gate.addReview(actor,rev[1],body.vote));}
      const steward=pathname.match(/^\/api\/requests\/(R-\d{3})\/steward-check$/);
      if(req.method==='POST'&&steward){const body=textFields(exactFields(await readJson(req),['ethicsStatus']),['ethicsStatus']);checkEventBudget();return send(res,200,gate.setStewardCheck(actor,steward[1],body.ethicsStatus));}
      const evaluate=pathname.match(/^\/api\/requests\/(R-\d{3})\/evaluate$/);
      if(req.method==='POST'&&evaluate){exactFields(await readJson(req,true));checkEventBudget();return send(res,200,gate.evaluate(actor,evaluate[1]));}
      const consent=pathname.match(/^\/api\/consents\/(CN-D-\d{3}-P-\d{3})\/withdraw$/);
      if(req.method==='POST'&&consent){exactFields(await readJson(req,true));checkEventBudget();return send(res,200,gate.withdrawConsent(actor,consent[1]));}
      if(req.method==='POST'&&pathname==='/api/access/authorize'){
        const body=textFields(exactFields(await readJson(req),['requestId','grantToken'],['termsHash']),['requestId','grantToken','termsHash']);checkEventBudget();return send(res,200,gate.access(actor,body.requestId,body.grantToken,body.termsHash));
      }
      return send(res,404,{error:'NOT_FOUND',message:'No such demo API endpoint.'});
    }catch(e){if(e.status===413){res.setHeader('Connection','close');req.resume();}return send(res,e.status||500,{error:e.code||'INTERNAL_ERROR',message:e.status?e.message:'Internal demo error'});}
  }
  if(req.method!=='GET')return send(res,405,'Method Not Allowed','text/plain');
  const assets={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/styles.css':'styles.css','/favicon.svg':'favicon.svg','/review.html':'review.html','/review.js':'review.js','/review.css':'review.css','/journey.html':'journey.html','/journey.js':'journey.js','/journey.css':'journey.css','/journey-copy.js':'journey-copy.js','/governance.html':'governance.html','/governance.js':'governance.js'};
  const filename=assets[pathname];
  if(!filename)return send(res,404,'Not Found','text/plain');
  fs.readFile(path.join(root,filename),(err,data)=>{
    if(err)return send(res,404,'Not Found','text/plain');
    send(res,200,data,mime[path.extname(filename)]||'application/octet-stream');
  });
}
function start(port=process.env.PORT||4173,host='127.0.0.1'){
  if(host!=='127.0.0.1')throw new Error('CommonsGate must bind to 127.0.0.1');
  const server=http.createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:8192},(req,res)=>{route(req,res).catch(e=>send(res,500,{error:'SERVER_ERROR',message:'Unexpected local demo error'}));});
  server.maxConnections=32;server.setTimeout(15000);
  server.listen(port,host,()=>console.log(`CommonsGate synthetic demo available at http://${host}:${server.address().port}`));
  return server;
}
if(require.main===module)start();
module.exports={start,gate};
