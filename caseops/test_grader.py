import copy, json, subprocess, sys, unittest
from pathlib import Path
import alternative, counterexample, reference
from grader import grade, invariant_cases
ROOT=Path(__file__).resolve().parent

def faults():
    def wrapped(edit):
        def run(c):c=copy.deepcopy(c);edit(c);return reference.investigate(c)
        return run
    def skip_scope(c):
        for key in ('provider_snapshot','policy'):
            if c[key]:c[key]['tenant_id']=c['tenant_id']
        for e in c['events']:e['tenant_id']=c['tenant_id']
    def age(c):
        if c['provider_snapshot']:c['provider_snapshot']['age_seconds']=0
    def exclusive(c):
        if c['provider_snapshot'] and c['provider_snapshot']['age_seconds']==300:c['provider_snapshot']['age_seconds']=301
    def mutate(c):
        result=reference.investigate(c);c['analyst_note']='changed caller input';return result
    return {'id_lookup':counterexample.investigate,'skip_scope':wrapped(skip_scope),
            'skip_freshness':wrapped(age),'reject_age_300':wrapped(exclusive),
            'coerce_fractional_amount':wrapped(lambda c:c.__setitem__('amount_minor',int(c['amount_minor']))),
            'mutate_input':mutate}

def audit():
    result={}
    for name,fn in {'reference':reference.investigate,'alternative':alternative.investigate,**faults()}.items():
        outcome=grade(fn,'dev');result[name]={k:{'passed':v['passed'],'total':v['total'],'failed_ids':[r['id'] for r in v['results'] if not r['passed']]} for k,v in outcome.items()}
    return result

class GraderTests(unittest.TestCase):
    def test_valid_alternative_and_reference_are_accepted(self):
        for fn in [reference.investigate,alternative.investigate]:
            for split in ['dev','transfer']:
                result=grade(fn,split)
                for suite in result.values():self.assertEqual(suite['passed'],suite['total'])
    def test_id_lookup_passes_old_fixtures_but_fails_new_scope_and_identity_checks(self):
        result=grade(counterexample.investigate,'dev');self.assertEqual(result['fixtures']['passed'],6)
        misses={x['id'] for x in result['invariants']['results'] if not x['passed']}
        self.assertTrue({'scope-provider_snapshot','consistent-renaming','same-id-now-success'}<=misses)
    def test_each_deliberate_fault_is_detected_by_candidate_suite(self):
        for name,fn in faults().items():
            with self.subTest(name=name):
                suite=grade(fn,'dev')['invariants'];self.assertLess(suite['passed'],suite['total'])
    def test_feedback_targets_each_failed_invariant(self):
        report=grade(counterexample.investigate,'dev')
        for row in report['invariants']['results']:
            if not row['passed']:self.assertGreater(len(row['feedback']),30)
    def test_checks_do_not_call_reference_as_the_oracle(self):
        old=reference.investigate
        try:
            reference.investigate=lambda c: (_ for _ in ()).throw(AssertionError('Reference must not be called'))
            result=grade(alternative.investigate,'dev');self.assertEqual(result['invariants']['passed'],result['invariants']['total'])
        finally:reference.investigate=old
    def test_renaming_and_sequence_changes_have_stable_decisions(self):
        cases={c['id']:c for c in invariant_cases()}
        for key in ['consistent-renaming','reverse-events','duplicate-events','instruction-in-note']:
            self.assertEqual(alternative.investigate(cases[key]['input']),cases[key]['expected'])
    def test_frozen_checker_counterexample_reproduces(self):
        run=subprocess.run([sys.executable,str(ROOT/'audit/reproduce_v11.py')],capture_output=True,text=True,check=True)
        result=json.loads(run.stdout);self.assertEqual(result['dev']['passed'],6);self.assertEqual(result['transfer']['passed'],3)
        self.assertNotEqual(result['counterexample']['actual'],result['counterexample']['expected'])

    def test_event_permutation_changes_real_order_and_catches_arrival_status(self):
        cases={c['id']:c for c in invariant_cases()}
        original=json.loads((ROOT/'dev.json').read_text())[0]
        self.assertNotEqual(cases['reverse-events']['input']['events'],original['events'])
        def last_event(c):
            c=copy.deepcopy(c)
            if c['provider_snapshot'] and c['events']:c['provider_snapshot']['status']=c['events'][-1]['status']
            return reference.investigate(c)
        results={r['id']:r for r in grade(last_event,'dev')['invariants']['results']}
        self.assertFalse(results['duplicate-events']['passed'])

if __name__=='__main__':unittest.main()
