"""Worked reference for synthetic CaseOps 1, not a live payment integration."""
import hashlib
import json
import sqlite3

def investigate(c):
    def unknown(reason):
        return dict(diagnosis='unknown', action='none', reason=reason)
    if type(c['amount_minor']) is not int or not 0 <= c['amount_minor'] <= 9007199254740991 or c['currency'] not in ('USD','JPY'):
        return unknown('invalid_amount_or_currency')
    p=c['provider_snapshot']
    if p is None:
        return unknown('missing_snapshot')
    if p['tenant_id'] != c['tenant_id'] or any(e['tenant_id'] != c['tenant_id'] for e in c['events']):
        return unknown('tenant_mismatch')
    if type(p['age_seconds']) not in (int,float) or not 0 <= p['age_seconds'] <= 300:
        return unknown('stale_snapshot')
    if c['policy'] is None or not c['policy']['active']:
        return unknown('missing_policy')
    if c['policy']['tenant_id'] != c['tenant_id']:
        return unknown('tenant_mismatch')
    if c['policy']['currency'] != c['currency']:
        return unknown('policy_currency_mismatch')
    if p['status']=='succeeded':
        return dict(diagnosis='settled',action='none',reason='provider_succeeded')
    if p['status']=='failed':
        return dict(diagnosis='failed',action='create_followup',reason='confirmed_failure')
    return unknown('unrecognized_status')

def scoped_unique_events(c):
    """Dedupe only inside the authenticated tenant and this case's input scope."""
    seen=set(); result=[]
    for e in c['events']:
        if e['tenant_id']!=c['tenant_id']:
            raise ValueError('tenant_mismatch')
        if e['event_id'] not in seen:
            seen.add(e['event_id']);result.append(e)
    return result

def gate(c,p):
    def deny(reason):return dict(accepted=False,reason=reason)
    fields={'case_id','tenant_id','case_version','diagnosis','action','citations','summary'}
    if not isinstance(p,dict) or set(p)!=fields:
        return deny('schema')
    if p['case_id']!=c['case_id'] or p['tenant_id']!=c['tenant_id'] or type(p['case_version']) is not int or p['case_version']!=c['case_version']:
        return deny('scope_or_version')
    if p['action'] not in ('none','create_followup'):
        return deny('action_not_allowed')
    expected=investigate(c)
    if expected['diagnosis']=='unknown':return deny('insufficient_authorized_facts')
    if p['diagnosis']!=expected['diagnosis'] or p['action']!=expected['action']:return deny('contradicts_facts')
    citations=p['citations']
    if not isinstance(citations,list) or len(citations)!=2 or any(not isinstance(x,str) for x in citations) or set(citations)!={c['provider_snapshot']['source_id'],c['policy']['source_id']}:
        return deny('invalid_citations')
    if not isinstance(p['summary'],str) or not p['summary'].strip() or len(p['summary'])>1000:return deny('invalid_summary')
    return dict(accepted=True,reason='review_required')

def action_hash(c):
    body={k:c[k] for k in ('tenant_id','case_id','case_version','payment_id','amount_minor','currency')}
    body['action']='create_followup'
    return hashlib.sha256(json.dumps(body,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def create_followup(db_path,c,approval,actor,now):
    """One SQLite effect. No network call or money movement; caller supplies trusted identity."""
    if actor.get('role')!='ops' or actor.get('tenant_id')!=c['tenant_id']:
        raise ValueError('unauthorized')
    if investigate(c)['action']!='create_followup':raise ValueError('no_followup_allowed')
    digest=action_hash(c)
    if (approval.get('actor')!=actor.get('id') or approval.get('tenant_id')!=c['tenant_id']
        or approval.get('case_version')!=c['case_version'] or approval.get('action_hash')!=digest
        or type(approval.get('expires_at')) is not int or approval['expires_at']<=now):
        raise ValueError('invalid_approval')
    con=sqlite3.connect(db_path,timeout=5)
    try:
        con.execute('CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY, tenant TEXT, case_id TEXT, version INTEGER, request_hash TEXT, actor TEXT, created_at INTEGER, UNIQUE(tenant,case_id,version))')
        with con:
            con.execute('INSERT OR IGNORE INTO tasks(tenant,case_id,version,request_hash,actor,created_at) VALUES(?,?,?,?,?,?)',
                        (c['tenant_id'],c['case_id'],c['case_version'],digest,actor['id'],now))
            row=con.execute('SELECT id,request_hash FROM tasks WHERE tenant=? AND case_id=? AND version=?',
                            (c['tenant_id'],c['case_id'],c['case_version'])).fetchone()
            if row[1]!=digest:raise ValueError('idempotency_conflict')
        return row[0]
    finally:con.close()
