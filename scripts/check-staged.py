"""Review exact Git-index blobs. Output file/rule only, never matched values."""
import argparse, io, json, re, subprocess, sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
RULES={
    'user-home-path':re.compile(r'(?:[A-Za-z]:[\\/](?:Users|Documents and Settings)[\\/][^\s"<>]+|/(?:Users|home)/[^\s"<>]+)',re.I),
    'private-conversation':re.compile(r'(?:chatgpt-conversation|plugin)://|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}',re.I),
    'local-file-link':re.compile(r'file://',re.I),
    'private-key':re.compile(r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),
    'provider-token':re.compile(r'(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|sk-(?:proj-)?[A-Za-z0-9_-]{30,})'),
    'credential-url':re.compile(r'https?://[^\s/@:]+:[^\s/@]+@',re.I),
}
EMAIL=re.compile(r'[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}',re.I)
ALLOWED_EMAIL_DOMAINS={'example.com','example.org','example.net'}
DENIED_PARTS={'.git','.env','.aws','.ssh','.codex','.agents','.vercel','node_modules','__pycache__','.venv','venv','runs','reports','backups','private','scan-results'}
TEXT_SUFFIXES={'.html','.css','.js','.cjs','.json','.txt','.svg','.cmd','.py','.md'}

def git(*args):return subprocess.check_output(['git','-C',str(ROOT),*args])

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--export-text',type=Path,help='Private directory outside repo for a second scanner')
    parser.add_argument('--forbid-text',action='append',default=[],help='Additional local identifier to flag without printing it')
    args=parser.parse_args();findings=[];pdf_count=0;total=0
    if args.export_text:
        dest=args.export_text.resolve()
        if dest==ROOT or ROOT in dest.parents:raise SystemExit('Text export must be outside the repository.')
        if dest.exists() and any(dest.iterdir()):raise SystemExit('Use an empty text-export directory to avoid stale scan evidence.')
        dest.mkdir(parents=True,exist_ok=True)
    records=git('ls-files','--stage','-z').decode('utf-8').split('\0')
    for record in filter(None,records):
        meta,name=record.split('\t',1);mode,oid,stage=meta.split();p=Path(name);total+=1
        if mode not in {'100644','100755'} or stage!='0':findings.append((name,'unexpected Git object mode/stage'));continue
        if any(x.lower() in DENIED_PARTS or x.lower().startswith('.env.') for x in p.parts) or p.suffix.lower() in {'.db','.sqlite','.zip','.log','.key','.pem','.pfx','.p12'} or 'backup' in p.name.lower():findings.append((name,'private/generated path'))
        blob=git('cat-file','blob',oid)
        if len(blob)>5_000_000:findings.append((name,'unexpected large blob'));continue
        if p.suffix.lower()=='.pdf':
            try:from pypdf import PdfReader
            except ImportError:raise SystemExit('PDF scan requires pypdf. No PDF was silently skipped.')
            reader=PdfReader(io.BytesIO(blob));pdf_count+=1
            if reader.is_encrypted:findings.append((name,'encrypted PDF'));continue
            if reader.attachments:findings.append((name,'PDF embedded attachment'))
            catalog=reader.trailer['/Root']
            if '/OpenAction' in catalog or '/JavaScript' in catalog.get('/Names',{}):findings.append((name,'PDF active content needs review'))
            parts=[str(reader.metadata),str(reader.xmp_metadata or '')]
            for page in reader.pages:
                parts.append(page.extract_text() or '')
                for item in page.get('/Annots',[]):parts.append(str(item.get_object()))
            text='\n'.join(parts)
        elif p.suffix.lower() in TEXT_SUFFIXES or name in {'.gitignore','.gitattributes'}:
            try:text=blob.decode('utf-8-sig')
            except UnicodeDecodeError:findings.append((name,'unscanned binary'));continue
        else:findings.append((name,'unexpected file type'));continue
        for label,regex in RULES.items():
            # Documentation references to the generic file scheme are not a path.
            matches=list(regex.finditer(text))
            if label=='local-file-link':
                matches=[m for m in matches if m.end()<len(text) and text[m.end()] not in " '\"`\n\\)"]
                # Exact synthetic URL used to verify that clickable file URLs are rejected.
                if name in {'tests/core.test.cjs','scripts/check-staged.py'}:matches=[m for m in matches if not text.startswith("file:///private'",m.start())]
            if matches:findings.append((name,label))
        for email in EMAIL.findall(text):
            if email.rsplit('@',1)[1].lower() not in ALLOWED_EMAIL_DOMAINS:findings.append((name,'non-example email'));break
        if any(v and v.casefold() in text.casefold() for v in args.forbid_text):findings.append((name,'local identifier'))
        if args.export_text:
            target=dest/(name+'.txt');target.parent.mkdir(parents=True,exist_ok=True);target.write_text(text,encoding='utf-8')
    if not total:raise SystemExit('No staged/tracked blobs to inspect; stage the intended files first.')
    print(json.dumps({'scope':'full Git index, not only changed lines','files':total,'pdfs':pdf_count,'findings':[{'file':f,'rule':r} for f,r in findings]},indent=2))
    return 1 if findings else 0

if __name__=='__main__':sys.exit(main())
