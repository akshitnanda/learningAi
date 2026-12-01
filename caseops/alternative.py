"""Valid alternative: lazy ordered guards and a status-to-decision table.
No imports of the reference, grader, expected answers, or fixture IDs.
"""
def investigate(c):
    p=c['provider_snapshot'];q=c['policy'];amount=c['amount_minor']
    guards=[
        (lambda: type(amount) is not int or not 0<=amount<=9007199254740991 or c['currency'] not in {'USD','JPY'},'invalid_amount_or_currency'),
        (lambda: p is None,'missing_snapshot'),
        (lambda: p['tenant_id']!=c['tenant_id'] or any(x['tenant_id']!=c['tenant_id'] for x in c['events']),'tenant_mismatch'),
        (lambda: type(p['age_seconds']) not in {int,float} or not 0<=p['age_seconds']<=300,'stale_snapshot'),
        (lambda: q is None or not q['active'],'missing_policy'),
        (lambda: q['tenant_id']!=c['tenant_id'],'tenant_mismatch'),
        (lambda: q['currency']!=c['currency'],'policy_currency_mismatch')]
    for invalid,reason in guards:
        if invalid():return {'diagnosis':'unknown','action':'none','reason':reason}
    status={'succeeded':('settled','none','provider_succeeded'),'failed':('failed','create_followup','confirmed_failure')}
    return dict(zip(('diagnosis','action','reason'),status.get(p['status'],('unknown','none','unrecognized_status'))))
