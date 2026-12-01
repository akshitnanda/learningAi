const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const C=require('../assets/core.js');
test('fresh workspace has separate tracks and zero real progress',()=>{
  const s=C.fresh();assert.equal(C.completed(s.tracks.fde),0);assert.equal(C.nextDay(s.tracks.fde),1);
  s.tracks.fde.days[1]={checks:[true,true,true,true],notes:'A result',evidence:'repo'};
  assert.equal(C.completed(s.tracks.fde),1);assert.equal(C.nextDay(s.tracks.fde),2);assert.equal(C.completed(s.tracks.swe),0);
});
test('partially checked days do not count as completed',()=>{
  const s=C.fresh();s.tracks.fde.days[1]={checks:[true,true,false,true],notes:'',evidence:''};assert.equal(C.completed(s.tracks.fde),0);assert.equal(C.nextDay(s.tracks.fde),1);
});
test('complete roadmap stays within the day range',()=>{
  const s=C.fresh();for(let n=1;n<=30;n++)s.tracks.fde.days[n]={checks:[true,true,true,true],notes:'',evidence:''};assert.equal(C.completed(s.tracks.fde),30);assert.equal(C.nextDay(s.tracks.fde),30);
});
test('populated backup round-trips notes, scores, evidence and applications',()=>{
  const s=C.fresh();s.tracks.swe.days[3]={checks:[true,false,true,false],notes:'Newline\n<script>literal text</script>',evidence:'https://example.org'};
  s.tracks.swe.readiness=Array(12).fill(4);s.tracks.swe.portfolio['artifact-1']={done:true,evidence:'design.pdf'};
  s.tracks.swe.mocks.push({id:'m1',date:'2026-11-27',kind:'Coding',prompt:'Dedupe',notes:'Fix edges',scores:[3,4,2,4,3],critical:false});
  s.tracks.swe.applications.push({id:'a1',company:'Example',role:'Engineer',status:'Applied',url:'https://example.org/job',next:'2026-12-01',notes:'Ask about scope'});
  assert.deepEqual(C.parseBackup(C.exportBackup(s)),s);assert.equal(C.readiness(s.tracks.swe),48);
});
test('reject invalid JSON, old schema, partial data and out-of-range scores',()=>{
  assert.throws(()=>C.parseBackup('{bad'));assert.throws(()=>C.validate({version:99}));
  const s=C.fresh();delete s.tracks.swe;assert.throws(()=>C.validate(s));
  const a=C.fresh();a.tracks.fde.readiness[0]=6;assert.throws(()=>C.validate(a));
  const b=C.fresh();b.tracks.fde.days[31]={checks:[true,true,true,true],notes:'',evidence:''};assert.throws(()=>C.validate(b));
});
test('reject oversized records and non-boolean checkbox data',()=>{
  const s=C.fresh();s.tracks.fde.days[1]={checks:[true,true,true,'false'],notes:'',evidence:''};assert.throws(()=>C.validate(s));
  s.tracks.fde.days[1].checks[3]=false;s.tracks.fde.days[1].notes='x'.repeat(20001);assert.throws(()=>C.validate(s));
  assert.throws(()=>C.parseBackup('x'.repeat(5000001)));
});
test('hostile object keys do not enter state or alter object prototypes',()=>{
  const s=C.fresh();const raw=JSON.parse(JSON.stringify(s));raw.tracks.fde.days=JSON.parse('{"__proto__":{"checks":[true,true,true,true],"notes":"","evidence":""}}');
  assert.throws(()=>C.validate(raw));assert.equal({}.checks,undefined);
});
test('only explicit HTTP(S) links are clickable',()=>{
  assert.equal(C.safeURL('javascript:alert(1)'),'');assert.equal(C.safeURL('data:text/html,hi'),'');assert.equal(C.safeURL('file:///private'),'');assert.equal(C.safeURL('https://example.org/a'),'https://example.org/a');
});
test('curriculum is complete, source references are retained, and public package has no private identifier',()=>{
  const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../curriculum.json'),'utf8'));
  assert.equal(data.resources.length,24);
  for(const k of ['fde','swe']){assert.equal(data.tracks[k].days.length,30);assert.equal(data.tracks[k].articles.length,23);assert.equal(data.tracks[k].dimensions.length,12);assert.deepEqual(data.tracks[k].days.map(d=>d.number),Array.from({length:30},(_,i)=>i+1));for(const d of data.tracks[k].days)for(const field of ['title','study','build','prove','practice'])assert.ok(d[field].length>5);}
  assert.doesNotMatch(JSON.stringify(data), /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);assert.ok(!JSON.stringify(data).includes('C:\\Users\\'));
});
