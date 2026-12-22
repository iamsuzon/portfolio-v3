// Build the existing portfolio and the contact service into a single Worker ES module.
import './build-details.mjs';
import {cp, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {extname} from 'node:path';
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.txt':'text/plain; charset=utf-8',
  '.svg':'image/svg+xml', '.woff2':'font/woff2', '.jpg':'image/jpeg',
  '.webp':'image/webp', '.png':'image/png'
};
const files = {};
for (const name of (await readdir('public',{recursive:true})).sort()) {
  const type = types[extname(name)];
  if (!type) continue;
  const data = await readFile('public/'+name);
  const binary = !type.startsWith('text/') && !type.includes('svg');
  files['/'+name] = [type, binary, data.toString(binary ? 'base64' : 'utf8')];
}
const appsScript = await readFile('google/Code.gs','utf8');
const authentication = await readFile('worker/auth.mjs','utf8');
const administration = await readFile('worker/admin.mjs','utf8');
const notificationService = await readFile('worker/gmail.mjs','utf8');
const worker = await readFile('worker/index.mjs','utf8');
await mkdir('dist/server',{recursive:true});
await cp('.openai/hosting.json','dist/.openai/hosting.json');
await cp('drizzle','dist/drizzle',{recursive:true});
await writeFile('dist/server/index.js',[
  'const files = '+JSON.stringify(files)+';',
  'const appsScript = '+JSON.stringify(appsScript)+';',
  authentication, administration, notificationService, worker
].join('\n'));
console.log('Built Worker with',Object.keys(files).length,'portfolio files.');
