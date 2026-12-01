const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {files,publicPath}=require('../scripts/public-files.cjs');
test('public server boundary refuses Git metadata, user output and encoded sensitive paths',()=>{
  for(const name of ['/.git/config','/%2egit/config','/.env','/caseops/runs/result.json','/caseops/reports/result.json','/backup.json','/private/note.txt','/caseops/student.py.bak','/assets/unknown.js','/%00','/%ZZ','/..%5c.git%5cconfig','/caseops/%2e%2e/.git/config','/scripts/check-staged.py'])assert.equal(publicPath(name),null,name);
});
test('all published assets exist and normal app URLs still resolve',()=>{
  assert.equal(publicPath('/?release=1.2.0'),'index.html');assert.equal(publicPath('/assets/app.js'),'assets/app.js');
  for(const name of files)assert.ok(fs.statSync(path.join(__dirname,'..',name)).isFile(),name);
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');for(const match of html.matchAll(/(?:src|href)="([^"#]+)"/g))assert.ok(files.has(match[1]),match[1]);
});
