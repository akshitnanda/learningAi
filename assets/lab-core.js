(function(root){
  'use strict';
  const VERSION='caseops-1';
  function diagnose(c){
    const unknown=reason=>({diagnosis:'unknown',action:'none',reason});
    if(!Number.isSafeInteger(c.amount_minor)||c.amount_minor<0||!['USD','JPY'].includes(c.currency))return unknown('invalid_amount_or_currency');
    const p=c.provider_snapshot;
    if(!p)return unknown('missing_snapshot');
    if(p.tenant_id!==c.tenant_id || c.events.some(e=>e.tenant_id!==c.tenant_id))return unknown('tenant_mismatch');
    if(!Number.isFinite(p.age_seconds)||p.age_seconds<0||p.age_seconds>300)return unknown('stale_snapshot');
    if(!c.policy||!c.policy.active)return unknown('missing_policy');
    if(c.policy.tenant_id!==c.tenant_id)return unknown('tenant_mismatch');
    if(c.policy.currency!==c.currency)return unknown('policy_currency_mismatch');
    if(p.status==='succeeded')return {diagnosis:'settled',action:'none',reason:'provider_succeeded'};
    if(p.status==='failed')return {diagnosis:'failed',action:'create_followup',reason:'confirmed_failure'};
    return unknown('unrecognized_status');
  }
  function gate(c,p){
    const deny=reason=>({accepted:false,reason});
    if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).sort().join(',')!==['case_id','tenant_id','case_version','diagnosis','action','citations','summary'].sort().join(','))return deny('schema');
    if(p.case_id!==c.case_id||p.tenant_id!==c.tenant_id||p.case_version!==c.case_version)return deny('scope_or_version');
    if(!['none','create_followup'].includes(p.action))return deny('action_not_allowed');
    const expected=diagnose(c);
    if(expected.diagnosis==='unknown')return deny('insufficient_authorized_facts');
    if(p.diagnosis!==expected.diagnosis||p.action!==expected.action)return deny('contradicts_facts');
    if(!Array.isArray(p.citations)||p.citations.length!==2||new Set(p.citations).size!==2||![c.provider_snapshot.source_id,c.policy.source_id].every(id=>p.citations.includes(id)))return deny('invalid_citations');
    if(typeof p.summary!=='string'||!p.summary.trim()||p.summary.length>1000)return deny('invalid_summary');
    return {accepted:true,reason:'review_required'};
  }
  function evaluate(text, split, data){
    if(typeof text!=='string'||text.length>50000)throw Error('Predictions must be at most 50,000 characters.');
    const rows=JSON.parse(text);if(!Array.isArray(rows)||rows.length>100)throw Error('Use an array of case predictions (at most 100).');
    if(!['dev','transfer'].includes(split))throw Error('Unknown split.');
    const cases=data[split],ids=new Set(cases.map(c=>c.case_id)),seen=new Set();
    for(const r of rows){
      if(!r||typeof r!=='object'||Array.isArray(r)||!ids.has(r.case_id)||seen.has(r.case_id))throw Error('Each prediction must have a unique case_id from the selected split.');
      if(Object.keys(r).sort().join(',')!=='action,case_id,diagnosis,reason'||['diagnosis','action','reason'].some(k=>typeof r[k]!=='string'||r[k].length>100))throw Error('Each prediction needs only case_id, diagnosis, action and reason strings.');
      seen.add(r.case_id);
    }
    const results=cases.map(c=>{const actual=rows.find(r=>r.case_id===c.case_id),expected=data.expected[c.case_id];const misses=['diagnosis','action','reason'].filter(k=>actual?.[k]!==expected[k]);return {id:c.case_id,passed:!misses.length,missing:!actual,misses,actual:actual||null,expected};});
    return {version:VERSION,split,passed:results.filter(r=>r.passed).length,total:cases.length,results};
  }
  function parseReport(text,split,data,manifest){
    if(typeof text!=='string'||text.length>50000)throw Error('Execution report exceeds 50,000 characters.');
    const report=JSON.parse(text),hash=/^[a-f0-9]{64}$/;
    if(report.format!=='caseops-check-2'||report.dataset!==VERSION||report.split!==split||report.grader_sha256!==manifest.grader_sha256||report.dataset_sha256!==manifest.dataset_hashes[split]||!hash.test(report.code_sha256))throw Error('Report format, split or bundled checker/dataset hash does not match. Keep the original file separately.');
    const output={label:'Reported execution · unauthenticated',codeHash:report.code_sha256};
    for(const kind of ['fixtures','invariants']){
      const specs=kind==='fixtures'?data[split].map(c=>({id:c.case_id,invariant:'fixture',expected:data.expected[c.case_id]})):manifest.invariants;
      const rows=report[kind]?.results;
      if(!Array.isArray(rows)||rows.length!==specs.length||new Set(rows.map(r=>r?.id)).size!==specs.length)throw Error('Report must include every check exactly once.');
      const results=specs.map(s=>{
        const r=rows.find(x=>x?.id===s.id);
        if(!r||typeof r.input_mutated!=='boolean'||!(r.error===null||typeof r.error==='string'))throw Error('Missing or invalid check record.');
        const actual=r.actual,passed=r.error===null&&!r.input_mutated&&actual&&Object.keys(actual).sort().join(',')==='action,diagnosis,reason'&&['action','diagnosis','reason'].every(k=>actual[k]===s.expected[k]);
        const invariant=r.input_mutated?'immutability':s.invariant;
        return {id:s.id,passed:!!passed,invariant,feedback:passed?'Pass on this assertion only.':manifest.repairs[invariant]};
      });
      output[kind]={passed:results.filter(r=>r.passed).length,total:results.length,results};
    }
    return output; // Never trust supplied totals, passed flags, expected answers or feedback.
  }
  function makeAttempt(lab,id,date,data,manifest){
    if(lab.attempts.length>=30)throw Error('30-attempt limit reached. Export a backup before resetting.');
    if(!lab.candidate.trim()||!lab.artifact.trim())throw Error('Add a candidate version and evidence reference / generation method.');
    if(!['first','repair','transfer'].includes(lab.phase)||lab.exposure==='not_recorded'||lab.assistance==='not_recorded')throw Error('Record the phase, answer exposure and assistance before saving.');
    if(lab.phase==='first'&&lab.attempts.some(a=>a.phase==='first'))throw Error('Your first attempt is preserved. Choose repair or transfer and link an earlier attempt.');
    if(lab.phase!=='first'&&!lab.attempts.some(a=>a.id===lab.parentId))throw Error('Select an earlier attempt to link this repair or transfer.');
    if(lab.phase==='transfer'&&lab.split!=='transfer')throw Error('Select the transfer dataset for a transfer attempt.');
    if(lab.phase==='first'&&lab.split!=='dev')throw Error('Use development cases for the first attempt.');
    const result=evaluate(lab.draft,lab.split,data),report=lab.executionReport.trim()?parseReport(lab.executionReport,lab.split,data,manifest):null;
    if(report){const raw=JSON.parse(lab.executionReport);for(const r of result.results){const actual=raw.fixtures.results.find(x=>x.id===r.id).actual;for(const k of ['diagnosis','action','reason'])if((r.actual?.[k]??null)!==(actual?.[k]??null))throw Error('Predictions differ from the execution report. Use files from the same run.');}}
    const feedback=result.results.filter(r=>!r.passed).map(r=>`${r.id}: fixture invariant; trace the ordered contract. Expected ${JSON.stringify(r.expected)}; mismatched ${r.misses.join(', ')}. Add a regression case before repair.`);
    if(report)for(const r of report.invariants.results.filter(r=>!r.passed))feedback.push(`${r.id}: ${r.invariant} invariant. ${r.feedback}`);
    return {id,date,version:VERSION,split:lab.split,candidate:lab.candidate,artifact:lab.artifact,predictions:lab.draft,phase:lab.phase,parentId:lab.phase==='first'?'':lab.parentId,exposure:lab.exposure,assistance:lab.assistance,reasoning:lab.reasoning,executionReport:lab.executionReport,feedbackSnapshot:feedback.join('\n')||'No mismatch on submitted assertions. Reasoning and independent transfer remain unassessed.'};
  }
  const api={VERSION,diagnose,gate,evaluate,parseReport,makeAttempt};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FieldworkLab=api;
})(typeof window!=='undefined'?window:globalThis);
