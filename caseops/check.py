"""Execute trusted local code on fixtures AND public invariant checks.
No sandbox, secure exam, identity verification, or live-model assessment.
"""
import argparse, importlib, json, sys
from datetime import datetime, timezone
from pathlib import Path
from grader import ROOT, grade, digest

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--module',choices=['student','reference','alternative','counterexample'],default='student')
    parser.add_argument('--split',choices=['dev','transfer'],default='dev')
    args=parser.parse_args();module=importlib.import_module(args.module)
    outcome=grade(module.investigate,args.split)
    report=dict(format='caseops-check-2',dataset='caseops-1',split=args.split,candidate=args.module,
        created_at=datetime.now(timezone.utc).isoformat(),code_sha256=digest(Path(module.__file__)),
        dataset_sha256=digest(ROOT/(args.split+'.json')),grader_sha256=digest(ROOT/'grader.py'),
        **outcome,limitation='Local execution of public authored checks. Report is editable; no independent validation, reasoning grade, model benchmark or identity attestation. Candidate hash covers this file only, not imports.')
    out=ROOT/'runs';out.mkdir(exist_ok=True)
    stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ');filename=f'{args.module}-{args.split}-{stamp}'
    with (out/(filename+'-report.json')).open('x',encoding='utf-8') as f:json.dump(report,f,indent=2)
    rows=[dict(case_id=x['id'],**x['actual']) for x in outcome['fixtures']['results'] if x['actual'] is not None]
    with (out/(filename+'-predictions.json')).open('x',encoding='utf-8') as f:json.dump(rows,f,indent=2)
    print(json.dumps(report,indent=2));print('Saved '+filename+'-report.json in caseops/runs/',file=sys.stderr)
    return 0 if all(outcome[k]['passed']==outcome[k]['total'] for k in ('fixtures','invariants')) else 1
if __name__=='__main__':sys.exit(main())
