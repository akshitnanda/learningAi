const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {files,publicPath}=require('../scripts/public-files.cjs');
const {buildStatic}=require('../scripts/build-static.cjs');
test('public server boundary refuses Git metadata, user output and encoded sensitive paths',()=>{
  for(const name of ['/.git/config','/%2egit/config','/.env','/caseops/runs/result.json','/caseops/reports/result.json','/backup.json','/private/note.txt','/caseops/student.py.bak','/assets/unknown.js','/%00','/%ZZ','/..%5c.git%5cconfig','/caseops/%2e%2e/.git/config','/scripts/check-staged.py'])assert.equal(publicPath(name),null,name);
});
test('all published assets exist and normal app URLs still resolve',()=>{
  assert.equal(publicPath('/?release=1.2.0'),'index.html');assert.equal(publicPath('/assets/app.js'),'assets/app.js');
  for(const name of files)assert.ok(fs.statSync(path.join(__dirname,'..',name)).isFile(),name);
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');for(const match of html.matchAll(/(?:src|href)="([^"#]+)"/g))assert.ok(files.has(match[1]),match[1]);
});
test('static build outputs only the allowlisted public files with exact bytes',()=>{
  const root=path.join(__dirname,'..');
  const tempDir=fs.mkdtempSync(path.join(os.tmpdir(),'fieldwork-dist-'));
  try{
    const result=buildStatic(tempDir);
    assert.equal(result.count,files.size);
    const built=[];
    (function walk(dir){
      for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
        const full=path.join(dir,entry.name);
        if(entry.isDirectory())walk(full);
        else built.push(path.relative(tempDir,full).split(path.sep).join('/'));
      }
    })(tempDir);
    assert.deepEqual(built.sort(),[...files].sort());
    for(const sample of ['index.html','guides/fde.pdf','caseops/dev.json']){
      assert.ok(fs.readFileSync(path.join(tempDir,sample)).equals(fs.readFileSync(path.join(root,sample))),sample);
    }
    for(const excluded of ['server.cjs','package.json','curriculum.json','scripts/check-staged.py','tests/core.test.cjs','vercel.json']){
      assert.equal(fs.existsSync(path.join(tempDir,excluded)),false,excluded);
    }
  }finally{
    fs.rmSync(tempDir,{recursive:true,force:true});
  }
});
test('vercel configuration specifies static build without Node serverless preset',()=>{
  const cfg=JSON.parse(fs.readFileSync(path.join(__dirname,'../vercel.json'),'utf8'));
  assert.equal(cfg.framework,null);
  assert.equal(cfg.buildCommand,'npm run build');
  assert.equal(cfg.outputDirectory,'dist');
});
