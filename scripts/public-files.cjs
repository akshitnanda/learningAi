// Explicit publication boundary for the optional local server. Unknown files fail closed.
const files = new Set([
  'index.html','README.txt','README.md','LICENSE.txt','THIRD_PARTY_NOTICES.txt',
  'SOURCE_AUDIT.txt','VERIFICATION.txt','SECURITY.txt',
  ...['mark.svg','app.css','app.js','core.js','curriculum.js','lab-data.js','lab-core.js','lab-ui.js','check-manifest.js'].map(x=>'assets/'+x),
  'guides/fde.pdf','guides/swe.pdf',
  ...['README.txt','CONTRACT.txt','GATE_CONTRACT.txt','stakeholder-notes.txt','dev.json','transfer.json','expected.json','model-proposals.json','predictions-template.json','student.py','reference.py','alternative.py','counterexample.py','check.py','grader.py','test_reference.py','test_grader.py','WORKED.txt','RUBRIC.txt','OBSERVATION_PROTOCOL.txt','ASSESSMENT_AUDIT.html'].map(x=>'caseops/'+x),
  ...['manifest.json','v11-counterexample.json','grader-results.json','cli-results.json','legacy_check.py','reproduce_v11.py'].map(x=>'caseops/audit/'+x)
]);
function publicPath(url){
  try {
    const pathname=decodeURIComponent(new URL(url,'http://localhost').pathname);
    if(pathname.includes('\\')||pathname.includes('\0'))return null;
    const file=pathname==='/'?'index.html':pathname.slice(1);
    return files.has(file)?file:null;
  }catch{return null;}
}
module.exports={files,publicPath};
