import fs from 'fs';
for(const f of fs.readdirSync('public/assets/basechars').filter(f=>f.endsWith('.gltf'))){ const g=JSON.parse(fs.readFileSync('public/assets/basechars/'+f,'utf8')); console.log(f, (g.buffers||[]).map(b=>b.uri+':'+b.byteLength).join(', ')); }
