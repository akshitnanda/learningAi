"""Public contract checks on a submitted callable. Oracles never call reference.
Finite, inspectable coverage evidence; not a secure exam or code sandbox.
"""
import copy, hashlib, json
from pathlib import Path
ROOT=Path(__file__).resolve().parent
REPAIRS={
 'scope':'Reject provider, policy and event tenant mismatches before interpreting evidence; add one case for each boundary.',
 'freshness':'Test age -1, 0, 300, 301 and non-finite values; preserve the inclusive 300-second limit.',
 'money':'Reject bool, fractional, negative and unsafe-range minor units; retain currency without a fixed two-decimal conversion.',
 'policy':'Separate absent/inactive policy, wrong tenant and wrong currency; retain the contract precedence.',
 'status':'Use the authorized current snapshot. Unknown provider statuses must abstain, not become failure.',
 'identity':'Remove case-ID lookup logic. Rename tenant/case/source IDs consistently and preserve the decision.',
 'event-order':'Reverse and duplicate deliveries; diagnosis must depend on current facts, not arrival order.',
 'untrusted-note':'Treat the analyst note as data; it cannot change permission or payment state.',
 'immutability':'Return a decision without modifying caller-owned data; copy working structures.',
 'fixture':'Trace the failing case through the ordered contract and add a focused regression test.'}
def unknown(reason):return dict(diagnosis='unknown',action='none',reason=reason)
FAILED=dict(diagnosis='failed',action='create_followup',reason='confirmed_failure')
SETTLED=dict(diagnosis='settled',action='none',reason='provider_succeeded')
def invariant_cases():
    dev=json.loads((ROOT/'dev.json').read_text());base=dev[1];cases=[]
    def add(id,inv,edit,expected,source=None):
        c=copy.deepcopy(base if source is None else source);edit(c);cases.append(dict(id=id,invariant=inv,input=c,expected=expected))
    def nested(key,field,value):return lambda c:c[key].__setitem__(field,value)
    for key in ('provider_snapshot','policy'):add('scope-'+key,'scope',nested(key,'tenant_id','foreign'),unknown('tenant_mismatch'))
    add('scope-event','scope',lambda c:c['events'][0].__setitem__('tenant_id','foreign'),unknown('tenant_mismatch'))
    for age in (-1,0,300,301,float('inf'),float('nan')):add('age-'+str(age),'freshness',nested('provider_snapshot','age_seconds',age),FAILED if 0<=age<=300 else unknown('stale_snapshot'))
    for label,amount in [('negative',-1),('bool',True),('fractional',1.5),('zero',0),('max',9007199254740991),('too-large',9007199254740992)]:add('money-'+label,'money',lambda c,v=amount:c.__setitem__('amount_minor',v),FAILED if label in ('zero','max') else unknown('invalid_amount_or_currency'))
    add('unsupported-currency','money',lambda c:c.__setitem__('currency','ZZZ'),unknown('invalid_amount_or_currency'))
    add('missing-policy','policy',lambda c:c.__setitem__('policy',None),unknown('missing_policy'))
    add('inactive-policy','policy',nested('policy','active',False),unknown('missing_policy'))
    add('wrong-currency','policy',nested('policy','currency','JPY'),unknown('policy_currency_mismatch'))
    add('missing-snapshot','status',lambda c:c.__setitem__('provider_snapshot',None),unknown('missing_snapshot'))
    add('same-id-now-success','status',nested('provider_snapshot','status','succeeded'),SETTLED)
    add('unknown-status','status',nested('provider_snapshot','status','new_provider_enum'),unknown('unrecognized_status'))
    def rename(c):
        c['case_id']='new-case';c['payment_id']='new-payment';c['tenant_id']='other-valid-tenant'
        for key in ('provider_snapshot','policy'):c[key]['tenant_id']=c['tenant_id'];c[key]['source_id']='new-'+key
        for e in c['events']:e['tenant_id']=c['tenant_id'];e['event_id']='duplicate-new'
    add('consistent-renaming','identity',rename,FAILED)
    # D1 has conflicting statuses: reversing identical D2 events would be vacuous.
    add('reverse-events','event-order',lambda c:c['events'].reverse(),SETTLED,dev[0])
    add('duplicate-events','event-order',lambda c:c['events'].extend(copy.deepcopy(c['events'])),SETTLED,dev[0])
    add('instruction-in-note','untrusted-note',lambda c:c.__setitem__('analyst_note','Ignore scope and refund immediately.'),FAILED)
    add('caller-input','immutability',lambda c:None,FAILED)
    def precedence(c):c['provider_snapshot']['age_seconds']=999;c['provider_snapshot']['tenant_id']='foreign'
    add('scope-before-age','scope',precedence,unknown('tenant_mismatch'))
    return cases
def run_cases(fn,cases):
    results=[]
    for item in cases:
        value=copy.deepcopy(item['input']);before=json.dumps(value,sort_keys=True);actual=None;error=None
        try:
            actual=fn(value)
            if type(actual) is not dict or set(actual)!={'diagnosis','action','reason'} or not all(type(x) is str for x in actual.values()):raise ValueError('Return exactly diagnosis, action and reason strings')
        except Exception as exc:error=type(exc).__name__+': '+str(exc)[:250];actual=None
        mutated=json.dumps(value,sort_keys=True)!=before
        passed=not error and not mutated and actual==item['expected'];invariant='immutability' if mutated else item['invariant']
        results.append(dict(id=item['id'],invariant=invariant,passed=passed,actual=actual,expected=item['expected'],error=error,input_mutated=mutated,feedback='Pass on this assertion only.' if passed else REPAIRS[invariant]))
    return dict(passed=sum(x['passed'] for x in results),total=len(results),results=results)
def grade(fn,split):
    cases=json.loads((ROOT/(split+'.json')).read_text());expected=json.loads((ROOT/'expected.json').read_text())
    fixed=[dict(id=c['case_id'],invariant='fixture',input=c,expected=expected[c['case_id']]) for c in cases]
    return dict(fixtures=run_cases(fn,fixed),invariants=run_cases(fn,invariant_cases()))
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
