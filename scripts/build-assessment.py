"""Rebuild public checker manifest and authored mutation evidence, not learner data."""
import sys,json,hashlib
from pathlib import Path
kit=Path(__file__).resolve().parents[1]/'caseops';sys.path.insert(0,str(kit))
from grader import invariant_cases, REPAIRS
from test_grader import audit
manifest=dict(format='caseops-check-2',repairs=REPAIRS,
    grader_sha256=hashlib.sha256((kit/'grader.py').read_bytes()).hexdigest(),
    dataset_hashes={s:hashlib.sha256((kit/(s+'.json')).read_bytes()).hexdigest() for s in ['dev','transfer']},
    invariants=[{k:v for k,v in c.items() if k!='input'} for c in invariant_cases()])
(kit/'audit/manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
(kit.parent/'assets/check-manifest.js').write_text('window.FIELDWORK_CHECK_MANIFEST = '+json.dumps(manifest)+';\n',encoding='utf-8')
(kit/'audit/grader-results.json').write_text(json.dumps(audit(),indent=2)+'\n',encoding='utf-8')
print('Rebuilt public manifest and authored grader results; not independent validation.')
