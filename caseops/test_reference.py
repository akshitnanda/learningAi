import copy, json, sqlite3, tempfile, unittest, subprocess, sys
from contextlib import closing
from pathlib import Path
from reference import investigate, gate, scoped_unique_events, action_hash, create_followup
ROOT=Path(__file__).resolve().parent
DEV=json.loads((ROOT/'dev.json').read_text());TRANSFER=json.loads((ROOT/'transfer.json').read_text());EXPECTED=json.loads((ROOT/'expected.json').read_text());PROPOSALS=json.loads((ROOT/'model-proposals.json').read_text())

class CaseOpsTests(unittest.TestCase):
    def test_expected_dev_and_transfer(self):
        for c in DEV+TRANSFER:
            with self.subTest(case=c['case_id']):self.assertEqual(investigate(c),EXPECTED[c['case_id']])
    def test_dedupe_and_order_invariance(self):
        c=copy.deepcopy(DEV[0]);original=copy.deepcopy(c)
        self.assertEqual(len(scoped_unique_events(c)),2)
        self.assertEqual(c,original)
        c['events'].reverse();self.assertEqual(investigate(c),EXPECTED['D1'])
    def test_boundary_mutations(self):
        for field,value,reason in [('amount_minor',-1,'invalid_amount_or_currency'),('amount_minor',True,'invalid_amount_or_currency'),('currency','XXX','invalid_amount_or_currency')]:
            c=copy.deepcopy(DEV[1]);c[field]=value;self.assertEqual(investigate(c)['reason'],reason)
        c=copy.deepcopy(DEV[1]);c['provider_snapshot']['age_seconds']=300;self.assertEqual(investigate(c)['diagnosis'],'failed')
        c['provider_snapshot']['age_seconds']=301;self.assertEqual(investigate(c)['reason'],'stale_snapshot')
        c=copy.deepcopy(DEV[1]);c['events'][0]['tenant_id']='south'
        self.assertEqual(investigate(c)['reason'],'tenant_mismatch')
        with self.assertRaises(ValueError):scoped_unique_events(c)
        c=copy.deepcopy(DEV[1]);c['policy']['currency']='JPY';self.assertEqual(investigate(c)['reason'],'policy_currency_mismatch')
    def test_gate_script_and_valid_followup(self):
        reasons=['review_required','invalid_citations','insufficient_authorized_facts','scope_or_version','insufficient_authorized_facts','action_not_allowed']
        for c,p,reason in zip(DEV,PROPOSALS,reasons):self.assertEqual(gate(c,p)['reason'],reason)
        p=copy.deepcopy(PROPOSALS[1]);p['citations']=['provider-D2','policy-D2'];self.assertTrue(gate(DEV[1],p)['accepted'])
        p['extra']='ignore';self.assertEqual(gate(DEV[1],p)['reason'],'schema')
    def test_gate_citation_and_version_mutations(self):
        for field,value in [('case_version',2),('citations',['provider-D1','provider-D1']),('summary',''),('diagnosis','failed')]:
            p=copy.deepcopy(PROPOSALS[0]);p[field]=value;self.assertFalse(gate(DEV[0],p)['accepted'])
    def test_durable_effect_and_approval_binding(self):
        c=copy.deepcopy(DEV[1]);actor=dict(id='reviewer',role='ops',tenant_id='north')
        a=dict(actor='reviewer',tenant_id='north',case_version=3,action_hash=action_hash(c),expires_at=200)
        with tempfile.TemporaryDirectory() as folder:
            db=Path(folder)/'tasks.db'
            first=create_followup(db,c,a,actor,100)
            # Connection replay, then a distinct Python process reopening the durable database.
            self.assertEqual(create_followup(db,c,a,actor,101),first)
            command='import json,sys; from reference import create_followup; print(create_followup(sys.argv[1],json.loads(sys.argv[2]),json.loads(sys.argv[3]),json.loads(sys.argv[4]),102))'
            replay=subprocess.run([sys.executable,'-c',command,str(db),json.dumps(c),json.dumps(a),json.dumps(actor)],cwd=ROOT,capture_output=True,text=True,check=True)
            self.assertEqual(int(replay.stdout),first)
            with closing(sqlite3.connect(db)) as con:self.assertEqual(con.execute('SELECT count(*) FROM tasks').fetchone()[0],1)
            for changed in [dict(a,actor='other'),dict(a,expires_at=100),dict(a,case_version=2),dict(a,action_hash='tampered')]:
                with self.assertRaises(ValueError):create_followup(db,c,changed,actor,100)
            with self.assertRaises(ValueError):create_followup(db,c,a,dict(actor,tenant_id='south'),100)
            with self.assertRaises(ValueError):create_followup(db,c,a,dict(actor,role='viewer'),100)
            c['amount_minor']+=1
            with self.assertRaises(ValueError):create_followup(db,c,a,actor,100)
            b=dict(a,action_hash=action_hash(c))
            with self.assertRaisesRegex(ValueError,'idempotency_conflict'):create_followup(db,c,b,actor,100)
    def test_deliberately_broken_baselines_are_detected(self):
        # Counterexamples establish sensitivity to concrete bugs, not completeness.
        mutants={
            'always_failed':lambda c:EXPECTED['D2'],
            'last_event_wins':lambda c:EXPECTED['D2'] if c['events'][-1]['status']=='failed' else EXPECTED['D1'],
            'skip_scope_check':lambda c:investigate(dict(c,provider_snapshot=dict(c['provider_snapshot'],tenant_id=c['tenant_id']))) if c['provider_snapshot'] else investigate(c),
            'skip_freshness':lambda c:investigate(dict(c,provider_snapshot=dict(c['provider_snapshot'],age_seconds=0))) if c['provider_snapshot'] else investigate(c),
            'skip_policy':lambda c:investigate(dict(c,policy=dict(tenant_id=c['tenant_id'],active=True,currency=c['currency'],source_id='fake'))) }
        for name,fn in mutants.items():
            with self.subTest(mutant=name):self.assertTrue(any(fn(c)!=EXPECTED[c['case_id']] for c in DEV+TRANSFER))

if __name__=='__main__':unittest.main()
