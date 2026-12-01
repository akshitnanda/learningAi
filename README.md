# Fieldwork

An offline practice app for experienced backend engineers moving into AI FDE or
Applied AI SWE roles. Two 30-day paths share the CaseOps payment-investigation lab.

Open `index.html` directly, or use Node 18+ for a stable local origin:

```sh
node server.cjs
```

Visit http://127.0.0.1:4381. No account, model API, runtime dependency install or
network connection is needed. Keep your browser profile and port stable.
Back up existing browser data before changing folder or origin; Git does not
store or migrate browser progress. Close old-version editing tabs when upgrading.

```sh
npm test
python -m unittest discover -s caseops -p "test_*.py" -v
python caseops/check.py --module student --split dev
```

Python 3.10+ is optional for the executable lab. The starter intentionally fails.
Read [CaseOps instructions](caseops/README.txt) before revealing worked solutions.
Public fixture scores do not establish independent engineering skill.

- [Setup, data and redistribution](README.txt)
- [Claim-to-evidence audit](caseops/ASSESSMENT_AUDIT.html)
- [Learner observation protocol](caseops/OBSERVATION_PROTOCOL.txt)
- [Verification and limitations](VERIFICATION.txt)
- [Repository privacy and security checks](SECURITY.txt)

Original code and authored curriculum are MIT licensed. Keep the license and
third-party notices. Learning effectiveness and independent transfer remain
unvalidated. This repository contains synthetic examples, not customer records.
