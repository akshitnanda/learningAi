const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const data=JSON.parse(fs.readFileSync(path.join(root,'curriculum.json'),'utf8'));
if(!data.tracks || !['fde','swe'].every(k=>data.tracks[k]?.days?.length===30)) throw new Error('Expected two 30-day tracks.');
fs.writeFileSync(path.join(root,'assets','curriculum.js'),'window.FIELDWORK_DATA = '+JSON.stringify(data)+';\n');
console.log('Updated assets/curriculum.js from curriculum.json');
