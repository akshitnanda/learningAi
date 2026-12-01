"""Run a local, trusted student module. This is not an untrusted-code sandbox."""
import argparse, hashlib, importlib, json
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parent
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--module',choices=['student','reference'],default='student')
    parser.add_argument('--split',choices=['dev','transfer'],default='dev')
    args=parser.parse_args()
    dataset=ROOT/(args.split+'.json');cases=json.loads(dataset.read_text())
    expected=json.loads((ROOT/'expected.json').read_text());module=importlib.import_module(args.module)
    rows=[];results=[]
    for c in cases:
        try:
            result=module.investigate(c)
            valid=isinstance(result,dict) and set(result)=={'diagnosis','action','reason'} and all(isinstance(v,str) for v in result.values())
            if not valid:raise ValueError('Result must contain exactly diagnosis/action/reason strings')
            rows.append(dict(case_id=c['case_id'],**result))
            results.append(dict(case_id=c['case_id'],passed=result==expected[c['case_id']],actual=result,expected=expected[c['case_id']]))
        except Exception as exc:
            results.append(dict(case_id=c['case_id'],passed=False,error=type(exc).__name__+': '+str(exc)))
    report=dict(dataset='caseops-1',split=args.split,candidate=args.module,
        code_sha256=hashlib.sha256(Path(module.__file__).read_bytes()).hexdigest(),
        dataset_sha256=hashlib.sha256(dataset.read_bytes()).hexdigest(),
        passed=sum(x['passed'] for x in results),total=len(cases),results=results,
        limitation='Public synthetic fixtures; neither live model performance nor independent learner skill.')
    out=ROOT/'reports';out.mkdir(exist_ok=True)
    (out/f'{args.module}-{args.split}-predictions.json').write_text(json.dumps(rows,indent=2)+'\n')
    (out/f'{args.module}-{args.split}-report.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2));return 0 if report['passed']==report['total'] else 1
if __name__=='__main__':sys.exit(main())
