FIELDWORK 1.2.0
Your local AI engineering workbench

START HERE
1. Extract the entire ZIP into a permanent folder.
2. Open index.html in a current Chrome, Edge, Firefox or Safari browser.
   On Windows you can also double-click "Start Fieldwork.cmd".
3. Choose AI Forward Deployed Engineer or Applied AI Software Engineer.
4. Open CaseOps lab and take the short baseline assessment.
   Continue through the mapped daily build blocks; the roadmap stays 30 days.
5. Use Backup regularly. Keep the JSON file private and outside this folder.

There is no account, API key, package installation, cloud service or network
dependency for the app itself. External resource links need the internet.
The app is a learning and tracking product. It does not build the CaseOps
capstone automatically, call models, send applications or run live interviews.
It checks submitted prediction outputs; the optional Python kit runs local code.

WHAT IS INCLUDED
- Two independent 30-day plans (60 daily sessions)
- 46 path-specific reference articles drawn from the authored guides
- Task checklists, daily notes and artifact references
- Portfolio evidence tracking and Markdown export
- Clearly labeled self-assessment, mock interview log and application CRUD
- CaseOps baseline, competency criteria, retained attempts and review records
- Synthetic fixtures, Python starter/reference, executable checks and worked reasoning
- Copyable backup text and paste-to-restore as alternatives to file dialogs
- Search, topic filters, bookmarks and article printing
- Focus timer, JSON backup/import with validation and replacement review
- Both 36-page PDF guides with a public provenance page
- Editable HTML, CSS and JavaScript; no runtime third-party libraries

DATA AND OFFLINE BEHAVIOR
Data lives in localStorage in the browser profile, not in curriculum.json
or the app folder. Different browsers, profiles, file locations and origins
may have separate storage. Browser treatment of file:// storage varies.
Moving the folder or clearing browser data can make progress unavailable.
Always export before upgrading, moving, resetting or changing the server URL.
Import the backup in the new location. Import replaces both tracks after
confirmation. Invalid imports do not change the current workspace.
If storage is unavailable, an on-screen warning appears and the app works
in memory. Export before closing. Use one editing tab at a time; concurrent
edits use the most recently saved workspace. The focus timer is session-only.
Local data is not encrypted. Backups include your notes and application data.

OPTIONAL STABLE LOCAL URL
If Node.js 18+ is already installed:
  node server.cjs
Then visit http://127.0.0.1:4381 in your browser. Keep the server port stable.
Stop with Ctrl+C. The server binds only to your computer's loopback address.
You can pass another port: node server.cjs 4382
This is an optional static server, not a backend or network team service.
The portable file and localhost editions have separate browser workspaces;
use Backup / Import to move your data between them.

REDISTRIBUTION
Share the clean release ZIP, not personal backups or your working app folder.
caseops/runs/ contains local reports; learner code and reports may be private.
Progress is never baked into the package. Preserve LICENSE.txt and
THIRD_PARTY_NOTICES.txt. The MIT license covers original app code and authored
curriculum to the extent those materials are licensable. Referenced websites,
trademarks, third-party material and font programs retain their own terms.
No affiliation with OpenAI, Anthropic, Microsoft or Google is claimed.
The name Fieldwork is a working product name, not a trademark clearance.

CUSTOMIZATION
- assets/app.css: colors, layout and typography (uses system fonts).
- assets/app.js: screens and UI interactions.
- assets/core.js: versioned data schema, validation and progress calculation.
- curriculum.json: readable content source; edit this then run:
    node scripts/build-content.cjs
  This regenerates assets/curriculum.js. Do not change day IDs or schema
  assumptions without a migration plan. Refresh the browser after editing.
- guides/: the public companion PDFs.
- tests/: run npm test for all Node core and lab checks.
- caseops/: Python kit, contracts, rubric, synthetic records and reports.
- caseops/lab-content.json: edit lab content, then node scripts/build-lab.cjs.
  Keep dataset contract/version stable or implement an attempt migration.
- After editing grader.py or fixtures: python scripts/build-assessment.py.
  This rebuilds the browser report manifest and authored mutation evidence.

VERSIONING
Product: 1.2.0, November 30, 2026.
Backup schema: 3. Schema 1 and 2 imports migrate while retaining existing
progress and practice records. Legacy attempts keep unknown exposure/assistance;
feedback not saved by version 1.1 is explicitly marked unavailable.
The browser storage key remains unchanged. New attempts retain reasoning,
feedback, report text, exposure/assistance and links between first/repair/transfer.
Schema 3 backups cannot be read by older releases. Close old-version tabs before
using this release. Keep a private pre-upgrade backup if you need to roll back.
For a new folder or port, restore a backup; browser storage does not move with
the ZIP. Unknown future schema versions are rejected, not guessed.
Resource review date: November 26, 2026. Recheck APIs and hiring guidance.
Original source PDF access gaps remain disclosed in the app and PDFs.
Private chat identifiers and filesystem paths are omitted from the package.

NEXT RELEASE IDEAS
These are not implemented: signed desktop installers, cross-device sync,
team accounts, hosted assessments and automatic curriculum updates. The
static app can be wrapped or hosted later, with a separate data design.

RELEASE EVIDENCE
Read VERIFICATION.txt for checks and limits, SOURCE_AUDIT.txt for provenance,
caseops/ASSESSMENT_AUDIT.html for the claim-to-evidence matrix and reproduced
counterexample, and caseops/OBSERVATION_PROTOCOL.txt for pending learner review.
The PDFs are unchanged references; the smaller executable lab supersedes their
larger suggested project-size targets for this first slice.
