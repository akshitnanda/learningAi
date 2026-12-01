const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const C=require('../assets/core.js'),L=require('../assets/lab-core.js'),D=require('../caseops/lab-content.json');
const clone=x=>JSON.parse(JSON.stringify(x));
test('schema 1 migrates without losing existing progress, notes, ratings, mocks or applications',()=>{
  const old=C.fresh();old.version=1;for(const k of ['fde','swe'])delete old.tracks[k].lab;
  old.tracks.fde.days[7]={checks:[true,false,true,false],notes:'Keep my notes',evidence:'repo/commit'};
  old.tracks.swe.readiness[3]=4;old.tracks.swe.bookmarks=['swe-21'];
  old.tracks.fde.portfolio['artifact-1']={done:true,evidence:'brief'};
  old.tracks.swe.mocks=[{id:'m1',date:'2026-11-29',kind:'Coding',prompt:'Scope',notes:'Keep',scores:[1,2,3,4,1],critical:true}];
  old.tracks.fde.applications=[{id:'a1',company:'Example',role:'Engineer',status:'Saved',url:'',next:'',notes:'Keep'}];
  const migrated=C.parseBackup(JSON.stringify(old));assert.equal(migrated.version,3);
  for(const k of ['fde','swe']){const t=clone(migrated.tracks[k]);delete t.lab;assert.deepEqual(t,old.tracks[k]);assert.equal(migrated.tracks[k].lab.attempts.length,0);}
  assert.deepEqual(C.parseBackup(C.exportBackup(migrated)),migrated);
});
test('new practice fields persist in backup and reset produces completely empty paths',()=>{
  const s=C.fresh(),lab=s.tracks.fde.lab;
  lab.baseline={answers:[1,2,0,1],submitted:true,notes:'First explanation'};
  lab.stages.frame='Scope evidence';lab.reviews.reconcile={artifact:'code.py',reviewer:'Peer',feedback:'Reproduced',score:3};
  lab.draft=JSON.stringify(D.dev.map(c=>({case_id:c.case_id,...D.expected[c.case_id]})));
  lab.exposure='not_seen';lab.assistance='none';lab.candidate='commit1';lab.artifact='manual exercise';
  lab.attempts=[L.makeAttempt(lab,'one','2026-11-29T12:00:00Z',D,require('../caseops/audit/manifest.json'))];
  const stored=C.exportBackup(s);assert.deepEqual(C.parseBackup(stored),s);
  const reset=C.fresh();for(const t of Object.values(reset.tracks)){assert.equal(C.completed(t),0);assert.equal(C.readiness(t),0);assert.equal(t.lab.attempts.length,0);assert.equal(t.lab.baseline.submitted,false);assert.deepEqual(t.lab.stages,{});assert.deepEqual(t.lab.reviews,{});}
  assert.deepEqual(C.parseBackup(stored),s); // prior backup survives reset
});
test('malformed practice imports fail without mutating the source workspace',()=>{
  const original=C.fresh(), before=JSON.stringify(original);
  for(const mutate of [s=>s.tracks.fde.lab.baseline.answers[0]=7,s=>s.tracks.fde.lab.baseline.submitted=true,s=>s.tracks.fde.lab.reviews.bad={},s=>s.tracks.fde.lab.split='secret',s=>s.tracks.fde.lab.draft='x'.repeat(50001)]){
    const invalid=clone(original);mutate(invalid);assert.throws(()=>C.validate(invalid));assert.equal(JSON.stringify(original),before);
  }
});
test('fixed contract matches every dev and transfer case without input mutation',()=>{
  const before=JSON.stringify(D);for(const c of [...D.dev,...D.transfer])assert.deepEqual(L.diagnose(c),D.expected[c.case_id]);assert.equal(JSON.stringify(D),before);
  const reversed=clone(D.dev[0]);reversed.events.reverse();assert.deepEqual(L.diagnose(reversed),D.expected.D1);
});
test('checker counts omissions, rejects duplicate/unknown IDs and rejects schema mismatch',()=>{
  assert.equal(L.evaluate('[]','dev',D).total,6);assert.equal(L.evaluate('[]','dev',D).passed,0);
  const row={case_id:'D1',...D.expected.D1};assert.equal(L.evaluate(JSON.stringify([row]),'dev',D).passed,1);
  for(const rows of [[row,row],[{...row,case_id:'T1'}],[{...row,extra:1}],{}])assert.throws(()=>L.evaluate(JSON.stringify(rows),'dev',D));
  assert.throws(()=>L.evaluate('{','dev',D));
});
test('same candidate output can be scored deterministically and regressions remain visible',()=>{
  const rows=D.dev.map(c=>({case_id:c.case_id,...D.expected[c.case_id]}));
  assert.equal(L.evaluate(JSON.stringify(rows),'dev',D).passed,6);rows[0].diagnosis='failed';
  const regressed=L.evaluate(JSON.stringify(rows),'dev',D);assert.equal(regressed.passed,5);assert.deepEqual(regressed.results[0].misses,['diagnosis']);
});
test('proposal gate rejects unsafe output and retains valid positive paths',()=>{
  assert.deepEqual(D.proposals.map((p,i)=>L.gate(D.dev[i],p).accepted),[true,false,false,false,false,false]);
  const fixed={...D.proposals[1],citations:['provider-D2','policy-D2']};assert.equal(L.gate(D.dev[1],fixed).accepted,true);
  for(const patch of [{tenant_id:'south'},{case_version:2},{action:'refund'},{citations:['provider-D1','provider-D1']},{summary:''},{extra:'instruction'}])assert.equal(L.gate(D.dev[0],{...D.proposals[0],...patch}).accepted,false);
});
test('boundary failures are actionable and scalar limits are explicit',()=>{
  let c=clone(D.dev[1]);c.provider_snapshot.age_seconds=301;assert.equal(L.diagnose(c).reason,'stale_snapshot');
  c=clone(D.dev[1]);c.amount_minor=true;assert.equal(L.diagnose(c).reason,'invalid_amount_or_currency');
  c=clone(D.dev[1]);c.policy.currency='JPY';assert.equal(L.diagnose(c).reason,'policy_currency_mismatch');
});
test('browser distribution is self-contained, competencies are complete, and days stay 30',()=>{
  const data=require('../curriculum.json');for(const k of ['fde','swe']){assert.equal(data.tracks[k].days.length,30);assert.equal(D.competencies[k].length,6);for(const c of D.competencies[k])for(const key of ['task','artifact','criteria','failure','transfer'])assert.ok(c[key].length);}
  const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
  for(const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)){assert.ok(!/^https?:/.test(m[1]));assert.ok(fs.existsSync(require('node:path').join(__dirname,'..',m[1])));}
});
