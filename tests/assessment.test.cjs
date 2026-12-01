const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../assets/core.js'),L=require('../assets/lab-core.js'),D=require('../caseops/lab-content.json'),M=require('../caseops/audit/manifest.json');
const clone=x=>JSON.parse(JSON.stringify(x));
function report(split='dev') {const rows=specs=>specs.map(s=>({id:s.id,actual:s.expected,error:null,input_mutated:false,passed:false}));return {format:M.format,dataset:'caseops-1',split,code_sha256:'a'.repeat(64),grader_sha256:M.grader_sha256,dataset_sha256:M.dataset_hashes[split],fixtures:{passed:999,total:999,results:rows(D[split].map(c=>({id:c.case_id,expected:D.expected[c.case_id]})))},invariants:{passed:999,total:999,results:rows(M.invariants)}};}
function ready(lab,split='dev'){Object.assign(lab,{candidate:'candidate1',artifact:'manual outputs; not code execution',exposure:'not_seen',assistance:'none',split,draft:JSON.stringify(D[split].map(c=>({case_id:c.case_id,...D.expected[c.case_id]})))});}
test('schema 2 migration retains all original attempt fields and marks exposure and assistance unknown',()=>{
  const old=C.fresh();old.version=2;const a={id:'legacy1',date:'2026-11-29',version:'caseops-1',split:'dev',candidate:'old',artifact:'file',predictions:'[]'};old.tracks.fde.lab.attempts=[a];
  const s=C.validate(old),b=s.tracks.fde.lab.attempts[0];for(const k of Object.keys(a))assert.equal(b[k],a[k]);assert.equal(b.phase,'legacy');assert.equal(b.exposure,'not_recorded');assert.equal(b.assistance,'not_recorded');assert.match(b.feedbackSnapshot,/Not retained/);assert.deepEqual(C.parseBackup(C.exportBackup(s)),s);
});
test('first attempt feedback, repair and transfer remain separate immutable snapshots through backup and reset',()=>{
  const s=C.fresh(),lab=s.tracks.fde.lab;ready(lab);lab.draft='[]';lab.reasoning='Initial uncertainty';
  const first=L.makeAttempt(lab,'first1','2026-11-30',D,M);lab.attempts.push(first);const frozen=JSON.stringify(first);
  ready(lab);Object.assign(lab,{phase:'repair',parentId:'first1',exposure:'hints',assistance:'ai',reasoning:'Repair scope handling'});lab.attempts.push(L.makeAttempt(lab,'repair1','2026-11-30',D,M));
  ready(lab,'transfer');Object.assign(lab,{phase:'transfer',parentId:'repair1',exposure:'solution',reasoning:'Public variation, answers already seen'});lab.attempts.push(L.makeAttempt(lab,'transfer1','2026-11-30',D,M));
  assert.equal(JSON.stringify(first),frozen);assert.match(first.feedbackSnapshot,/D1.*fixture invariant/);assert.equal(lab.attempts[1].assistance,'ai');
  const saved=C.exportBackup(s);assert.deepEqual(C.parseBackup(saved),s);assert.equal(C.fresh().tracks.fde.lab.attempts.length,0);assert.equal(C.parseBackup(saved).tracks.fde.lab.attempts.length,3);
});
test('new attempts require explicit exposure and assistance, valid linkage and a matching split',()=>{
  const lab=C.fresh().tracks.fde.lab;ready(lab);lab.assistance='not_recorded';assert.throws(()=>L.makeAttempt(lab,'a','d',D,M));lab.assistance='none';lab.exposure='not_recorded';assert.throws(()=>L.makeAttempt(lab,'a','d',D,M));lab.exposure='not_seen';lab.phase='repair';assert.throws(()=>L.makeAttempt(lab,'a','d',D,M));lab.phase='first';lab.attempts.push(L.makeAttempt(lab,'a','d',D,M));assert.throws(()=>L.makeAttempt(lab,'b','d',D,M));lab.phase='transfer';lab.parentId='a';assert.throws(()=>L.makeAttempt(lab,'b','d',D,M));
});
test('copied execution report is always labeled unauthenticated; supplied totals and verdicts are ignored',()=>{
  const input=report(),r=L.parseReport(JSON.stringify(input),'dev',D,M);assert.match(r.label,/unauthenticated/);assert.equal(r.fixtures.passed,6);assert.equal(r.invariants.total,28);
  input.invariants.results[0].actual={diagnosis:'settled',action:'none',reason:'provider_succeeded'};input.invariants.results[0].passed=true;
  const bad=L.parseReport(JSON.stringify(input),'dev',D,M);assert.equal(bad.invariants.passed,27);assert.match(bad.invariants.results[0].feedback,/tenant/);
});
test('omitted, duplicate, mismatched and mutated report observations do not get a pass',()=>{
  for(const mutate of [r=>r.invariants.results.pop(),r=>r.invariants.results[1]=r.invariants.results[0],r=>r.grader_sha256='b'.repeat(64),r=>r.split='transfer',r=>r.invariants.results[0].input_mutated='false']){const r=report();mutate(r);assert.throws(()=>L.parseReport(JSON.stringify(r),'dev',D,M));}
  const r=report();r.invariants.results[0].input_mutated=true;const scored=L.parseReport(JSON.stringify(r),'dev',D,M);assert.equal(scored.invariants.passed,27);assert.equal(scored.invariants.results[0].invariant,'immutability');
});
test('candidate report and predictions must agree; targeted invariant repair feedback is frozen',()=>{
  const lab=C.fresh().tracks.fde.lab;ready(lab);const r=report();r.invariants.results[0].actual=null;r.invariants.results[0].error='Broken scope';lab.executionReport=JSON.stringify(r);
  const a=L.makeAttempt(lab,'a','d',D,M);assert.match(a.feedbackSnapshot,/scope-provider_snapshot: scope invariant/);assert.equal(a.executionReport,lab.executionReport);lab.draft='[]';assert.throws(()=>L.makeAttempt(lab,'b','d',D,M));
});
test('schema 3 rejects forward parent links and invalid exposure without mutating the original',()=>{
  const s=C.fresh(),lab=s.tracks.fde.lab;ready(lab);lab.attempts.push(L.makeAttempt(lab,'a','d',D,M));const before=JSON.stringify(s);
  const bad=clone(s);bad.tracks.fde.lab.attempts[0].parentId='future';assert.throws(()=>C.validate(bad));bad.tracks.fde.lab.attempts[0].parentId='';bad.tracks.fde.lab.attempts[0].exposure='certified';assert.throws(()=>C.validate(bad));assert.equal(JSON.stringify(s),before);
});
test('local entrypoint loads manifest before the assessment UI and pure render escapes saved artifacts',()=>{
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),base=path.join(__dirname,'..'),html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const scripts=[...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]);assert.ok(scripts.indexOf('assets/check-manifest.js')>=0);assert.ok(scripts.indexOf('assets/check-manifest.js')<scripts.indexOf('assets/lab-ui.js'));
  const window={},sandbox={window};vm.createContext(sandbox);for(const name of ['assets/lab-data.js','assets/check-manifest.js','assets/lab-core.js','assets/lab-ui.js'])vm.runInContext(fs.readFileSync(path.join(base,name),'utf8'),sandbox);
  const s=C.fresh(),lab=s.tracks.fde.lab;ready(lab);lab.reasoning='<script>unsafe</script>';lab.attempts.push(L.makeAttempt(lab,'a','date',D,M));
  const ctx={current:()=>s.tracks.fde,track:()=> 'fde',heading:()=>''};const rendered=window.FieldworkLabUI.render(ctx,'workbench');assert.match(rendered,/Answer exposure/);assert.match(rendered,/Engineering reasoning · ungraded/);assert.ok(rendered.includes('&lt;script&gt;unsafe&lt;/script&gt;'));assert.ok(!rendered.includes('<script>unsafe'));
});
