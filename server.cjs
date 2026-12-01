/* Optional stable-origin preview. No dependencies; binds only to loopback. */
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {publicPath} = require('./scripts/public-files.cjs');
const root = __dirname;
const port = Number(process.argv[2] || 4381);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Use a port from 1024 to 65535.');
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.pdf':'application/pdf', '.json':'application/json; charset=utf-8', '.txt':'text/plain; charset=utf-8' };
http.createServer(async (req,res) => {
  if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405,{'Allow':'GET, HEAD'});return res.end(); }
  try {
    const filename=publicPath(req.url);
    if(!filename){res.writeHead(404);return res.end('Not found');}
    const requested = path.resolve(root,filename);
    const real = await fs.realpath(requested);
    if (real!==requested || !real.startsWith(root+path.sep)) { res.writeHead(403);return res.end('Forbidden'); }
    const stat = await fs.stat(real);
    if(!stat.isFile()) { res.writeHead(404);return res.end('Not found'); }
    const body = await fs.readFile(real);
    res.writeHead(200,{'Content-Type':mime[path.extname(real)]||'application/octet-stream','Content-Length':body.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
    res.end(req.method==='HEAD'?undefined:body);
  } catch { res.writeHead(404);res.end('Not found'); }
}).listen(port,'127.0.0.1',()=>console.log(`Fieldwork is available at http://127.0.0.1:${port}\nPress Ctrl+C to stop. Keep the same port to retain the same browser workspace.`)).on('error',error=>{console.error(error.message);process.exitCode=1;});
