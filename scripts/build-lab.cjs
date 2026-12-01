// Regenerate browser/CLI fixture copies from the editable lab content source.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),kit=path.join(root,'caseops');
const data=JSON.parse(fs.readFileSync(path.join(kit,'lab-content.json'),'utf8'));
if(data.version!=='caseops-1'||data.dev.length!==6||data.transfer.length!==3)throw Error('Unexpected lab contract. Version changes require a saved-attempt migration.');
fs.writeFileSync(path.join(root,'assets','lab-data.js'),'window.FIELDWORK_LAB = '+JSON.stringify(data)+';\n');
for(const [file,key] of [['dev.json','dev'],['transfer.json','transfer'],['expected.json','expected'],['model-proposals.json','proposals'],['predictions-template.json','template']])fs.writeFileSync(path.join(kit,file),JSON.stringify(data[key],null,2)+'\n');
console.log('Built CaseOps 1 browser data and CLI fixtures.');
