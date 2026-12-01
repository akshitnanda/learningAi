"""Run the frozen 1.1 checker against the ID-memorizing counterexample."""
import json, shutil, subprocess, sys, tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent;KIT=HERE.parent
def reproduce():
    results={}
    with tempfile.TemporaryDirectory() as folder:
        p=Path(folder)
        shutil.copy2(HERE/'legacy_check.py',p/'check.py')
        shutil.copy2(KIT/'counterexample.py',p/'student.py')
        for name in ['dev.json','transfer.json','expected.json']:shutil.copy2(KIT/name,p/name)
        for split in ['dev','transfer']:
            run=subprocess.run([sys.executable,str(p/'check.py'),'--module','student','--split',split],cwd=p,capture_output=True,text=True,check=True)
            report=json.loads(run.stdout)
            results[split]={'passed':report['passed'],'total':report['total'],'exit_code':run.returncode}
    sys.path.insert(0,str(KIT));from counterexample import investigate
    c=json.loads((KIT/'dev.json').read_text())[0]
    c['provider_snapshot']['tenant_id']='foreign-tenant'
    results['counterexample']={'mutation':'D1 provider snapshot belongs to another tenant','expected':{'diagnosis':'unknown','action':'none','reason':'tenant_mismatch'},'actual':investigate(c)}
    results['conclusion']='Frozen 1.1 checker accepts an implementation that ignores tenant scope. This demonstrates a grading coverage gap, not learner dishonesty.'
    return results
if __name__=='__main__':
    result=reproduce();(HERE/'v11-counterexample.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8');print(json.dumps(result,indent=2))
