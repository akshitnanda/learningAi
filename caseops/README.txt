CASEOPS 1 - ONE COMPLETE PRACTICE LOOP
Authored November 29, 2026. All records, quotes and policies are synthetic.

Use this sequence inside Fieldwork's existing 30 days. Start the baseline
assessment before opening WORKED.txt or reference.py. Work in the build blocks,
not in added study hours. Keep the same repo as you revisit it during the month.

1. Day 1: diagnostic + stakeholder-notes.txt. Write scope and unknowns.
2. Days 2-6: read CONTRACT.txt and dev.json. Implement student.py. Preserve its
   public function contract. Do not import the reference or expected.json.
3. Days 4-11: inspect model-proposals.json; implement/inspect GATE_CONTRACT.txt.
4. Days 9-12: review and test one approved, idempotent local follow-up effect.
5. Days 15-23: freeze code hash, then use transfer.json. Preserve your first
   result before repairing. A reviewer must invent truly unseen cases.
6. Days 22-30: complete your role extension and defend it using RUBRIC.txt.

Run from the fieldwork folder with Python 3.10+ (standard library only):
  python caseops/check.py --module student --split dev
  python caseops/check.py --module student --split transfer
  python -m unittest discover -s caseops -p "test_*.py" -v

The unfinished starter intentionally fails. check.py executes the candidate on
the fixed cases AND 28 public contract checks, and exits 1 for any failure.
It writes uniquely timestamped report/predictions files in caseops/runs/;
earlier runs are not overwritten. Keep copies of your actual source versions
and dependencies: the report hashes the candidate file but does not archive code.
Paste predictions and the matching optional caseops-check-2 report in the app.
Add code version/artifact, phase, reasoning and self-reported exposure/assistance.
Save the first attempt before repair. Link each repair/public transfer to an
earlier attempt. Feedback received is retained, including targeted invariant
repair exercises. Imported execution is unauthenticated; counts are recalculated
but the browser cannot prove the report's origin. Report and predictions must
agree. Reports from older checker versions stay on disk; record them as legacy
artifact references, not as new caseops-check-2 execution evidence.
The checker runs trusted local Python code without a sandbox or timeout.

After your first attempt, inspect the worked solution and reproduce it:
  python caseops/check.py --module reference --split dev
  python caseops/check.py --module reference --split transfer
  python caseops/check.py --module alternative --split dev
The alternative passes through a different implementation structure. It is
authored by the same agent, not an independent validation. The shipped legacy
reference reports demonstrate reference fixture behavior, not learner skill.
New check reports also cover public invariants. test_reference.py still tests
only the reference's gate/effect code; it cannot assess your gate/effect code.

The browser evaluates submitted predictions; it does not run Python or verify
their claimed origin. Do not claim code correctness from manually typed answers.
Fixture IDs and answers are public. Passing is practice evidence, not an exam
credential, hiring prediction, or production certification. No live model or
financial action occurs. SQLite effects create only local follow-up task rows.

The nine cases are a first slice, superseding the larger suggested project-size
targets in the companion PDFs for this release. Expand the dataset only when a
new failure or requirement justifies it. Keep existing daily IDs and saved work.

ASSESSMENT AUDIT AND REPRODUCTION
Open ASSESSMENT_AUDIT.html for the matrix, limits and results.
  python caseops/audit/reproduce_v11.py
The frozen checker accepts counterexample.py at 9/9 despite ignoring tenant
scope. The new checker rejects it (6/6 fixed dev, 8/28 invariant checks):
  python caseops/check.py --module counterexample --split dev
Expected exit code 1. Six deliberately faulty implementations in test_grader.py
are caught; reference and alternative pass. These are public authored tests,
not independent unseen cases or learner outcomes. Use OBSERVATION_PROTOCOL.txt
to collect the missing learner/reviewer evidence inside existing build blocks.
