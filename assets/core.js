(function (root) {
  'use strict';
  const VERSION = 3;
  const KEY = 'fieldwork.workspace.v1';
  const attemptContext = () => ({phase:'first',parentId:'',exposure:'not_recorded',assistance:'not_recorded',reasoning:'',executionReport:''});
  const newLab = () => ({ baseline: {answers:Array(4).fill(-1),submitted:false,notes:''}, draft:'', split:'dev', candidate:'', artifact:'', ...attemptContext(), stages:{}, reviews:{}, attempts:[] });
  const track = () => ({ days: {}, portfolio: {}, readiness: Array(12).fill(0), mocks: [], applications: [], bookmarks: [], lab:newLab() });
  const fresh = () => ({ version: VERSION, activeTrack: 'fde', updatedAt: null, tracks: { fde: track(), swe: track() } });
  const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const fail = msg => { throw new Error(msg); };
  function str(v, max, label) { if (typeof v !== 'string' || v.length > max) fail('Invalid ' + label + '.'); return v; }
  function number(v, max, label) { if (!Number.isInteger(v) || v < 0 || v > max) fail('Invalid ' + label + '.'); return v; }
  function bool(v) { if (typeof v !== 'boolean') fail('Invalid checkbox value.'); return v; }
  function list(v, max, label) { if (!Array.isArray(v) || v.length > max) fail('Invalid ' + label + '.'); return v; }
  function safeURL(v) { try { const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } }
  function validate(raw) {
    if (!isObject(raw) || ![1, 2, VERSION].includes(raw.version) || !['fde', 'swe'].includes(raw.activeTrack) || !isObject(raw.tracks)) fail('This is not a supported Fieldwork backup (schema 1, 2 or 3).');
    const result = fresh(); result.activeTrack = raw.activeTrack;
    result.updatedAt = raw.updatedAt === null ? null : str(raw.updatedAt, 50, 'save timestamp');
    for (const key of ['fde', 'swe']) {
      const input = raw.tracks[key], out = result.tracks[key];
      if (!isObject(input) || !isObject(input.days) || !isObject(input.portfolio)) fail('Missing track data.');
      for (const [id, day] of Object.entries(input.days)) {
        if (!/^(?:[1-9]|[12][0-9]|30)$/.test(id) || !isObject(day)) fail('Invalid day record.');
        if (list(day.checks, 4, 'day checklist').length !== 4) fail('A day needs four checklist items.');
        out.days[id] = { checks: day.checks.map(bool), notes: str(day.notes, 20000, 'day notes'), evidence: str(day.evidence, 2000, 'evidence') };
      }
      for (const [id, item] of Object.entries(input.portfolio)) {
        if (!/^artifact-[1-8]$/.test(id) || !isObject(item)) fail('Invalid portfolio record.');
        out.portfolio[id] = { done: bool(item.done), evidence: str(item.evidence, 2000, 'portfolio evidence') };
      }
      if (list(input.readiness, 12, 'readiness scores').length !== 12) fail('Readiness requires 12 dimensions.');
      out.readiness = input.readiness.map(v => number(v, 5, 'readiness score'));
      out.bookmarks = [...new Set(list(input.bookmarks, 50, 'bookmarks').map(v => {
        const s = str(v, 10, 'bookmark'); if (!new RegExp('^' + key + '-(?:[2-5]|1[6-9]|2[0-9]|3[0-4])$').test(s)) fail('Invalid bookmark.'); return s;
      }))];
      out.mocks = list(input.mocks, 500, 'mock interviews').map(item => {
        if (!isObject(item) || list(item.scores, 5, 'mock scores').length !== 5) fail('Invalid mock record.');
        return { id: str(item.id, 100, 'mock id'), date: str(item.date, 20, 'mock date'), kind: str(item.kind, 100, 'mock type'), prompt: str(item.prompt, 1000, 'mock prompt'), notes: str(item.notes, 20000, 'mock notes'), scores: item.scores.map(v => number(v, 4, 'mock score')), critical: bool(item.critical) };
      });
      out.applications = list(input.applications, 1000, 'applications').map(item => {
        if (!isObject(item)) fail('Invalid application.');
        const status = str(item.status, 30, 'application status');
        if (!['Saved', 'Applied', 'Screening', 'Interviewing', 'Offer', 'Closed'].includes(status)) fail('Invalid application status.');
        return { id: str(item.id, 100, 'application id'), company: str(item.company, 200, 'company'), role: str(item.role, 300, 'role'), status, url: str(item.url, 2000, 'job URL'), next: str(item.next, 20, 'next action date'), notes: str(item.notes, 20000, 'application notes') };
      });
      if(raw.version>=2){
        const lab=input.lab;if(!isObject(lab)||!isObject(lab.baseline)||!isObject(lab.stages)||!isObject(lab.reviews))fail('Missing practice data.');
        const b=lab.baseline;
        if(list(b.answers,4,'diagnostic answers').length!==4||b.answers.some(x=>!Number.isInteger(x)||x < -1||x > 2))fail('Invalid diagnostic answers.');
        if(b.submitted&&b.answers.includes(-1))fail('Submitted diagnostic must be complete.');
        out.lab.baseline={answers:[...b.answers],submitted:bool(b.submitted),notes:str(b.notes,10000,'diagnostic notes')};
        if(!['dev','transfer'].includes(lab.split))fail('Invalid practice split.');
        out.lab.split=lab.split;out.lab.draft=str(lab.draft,50000,'prediction draft');out.lab.candidate=str(lab.candidate,200,'candidate version');out.lab.artifact=str(lab.artifact,2000,'candidate artifact');
        for(const [id,value] of Object.entries(lab.stages)){
          if(!['frame','baseline','assist','effect','transfer','defense'].includes(id))fail('Invalid practice stage.');
          out.lab.stages[id]=str(value,10000,'stage evidence');
        }
        for(const [id,value] of Object.entries(lab.reviews)){
          if(!['reconcile','boundary','evaluate','defend',...(key==='fde'?['fde-discovery','fde-rollout']:['swe-contract','swe-reliability'])].includes(id)||!isObject(value))fail('Invalid competency review.');
          out.lab.reviews[id]={artifact:str(value.artifact,2000,'review artifact'),reviewer:str(value.reviewer,200,'reviewer'),feedback:str(value.feedback,10000,'review feedback'),score:number(value.score,4,'review score')};
        }
        out.lab.attempts=list(lab.attempts,30,'practice attempts').map(a=>{
          if(!isObject(a)||a.version!=='caseops-1'||!['dev','transfer'].includes(a.split))fail('Invalid practice attempt.');
          return {id:str(a.id,100,'attempt id'),date:str(a.date,50,'attempt date'),version:a.version,split:a.split,candidate:str(a.candidate,200,'candidate'),artifact:str(a.artifact,2000,'artifact'),predictions:str(a.predictions,50000,'predictions'),...(raw.version===2?{...attemptContext(),phase:'legacy',feedbackSnapshot:'Not retained by release 1.1; current fixture comparison is available.'}:validateContext(a)),...(raw.version===3?{feedbackSnapshot:str(a.feedbackSnapshot,20000,'retained feedback')}:{})};
        });
        if(raw.version===3)Object.assign(out.lab,validateContext(lab));
        const seen=new Set();
        for(const a of out.lab.attempts){
          if(a.phase!=='legacy'&&(seen.has(a.id)||!a.id))fail('Duplicate or empty attempt ID.');
          if(a.parentId&&!seen.has(a.parentId))fail('Attempt parent must precede this attempt.');
          if(['repair','transfer'].includes(a.phase)&&!a.parentId)fail('Repair and transfer attempts need an earlier attempt.');
          if(a.phase==='transfer'&&a.split!=='transfer')fail('Transfer phase requires transfer cases.');
          seen.add(a.id);
        }
      }
    }
    return result;
  }
  function validateContext(a){
    for(const [key,values] of Object.entries({phase:['first','repair','transfer','legacy'],exposure:['not_recorded','not_seen','hints','solution'],assistance:['not_recorded','none','ai','person','both']}))if(!values.includes(a[key]))fail('Invalid '+key+'.');
    return {phase:a.phase,parentId:str(a.parentId,100,'parent attempt'),exposure:a.exposure,assistance:a.assistance,reasoning:str(a.reasoning,10000,'engineering reasoning'),executionReport:str(a.executionReport,50000,'execution report')};
  }
  function day(state, id) { return state.days[id] || { checks: [false, false, false, false], notes: '', evidence: '' }; }
  const complete = d => d.checks.every(Boolean);
  const completed = t => Object.values(t.days).filter(complete).length;
  function nextDay(t) { for (let n = 1; n <= 30; n++) if (!complete(day(t, n))) return n; return 30; }
  const readiness = t => t.readiness.reduce((a, b) => a + b, 0);
  function exportBackup(state) { return JSON.stringify(validate(state), null, 2); }
  function parseBackup(text) { if (text.length > 5000000) fail('Backup exceeds the 5 MB limit.'); return validate(JSON.parse(text)); }
  const api = { VERSION, KEY, fresh, validate, day, complete, completed, nextDay, readiness, safeURL, exportBackup, parseBackup };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FieldworkCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
