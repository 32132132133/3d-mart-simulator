import fs from 'fs';
function glbJson(p){const b=fs.readFileSync(p);const len=b.readUInt32LE(12);return JSON.parse(b.slice(20,20+len).toString('utf8'));}
const ual=glbJson('public/assets/animations/UAL1.glb');
console.log('UAL animations:', (ual.animations||[]).map(a=>a.name).join(', '));
console.log('UAL nodes count', (ual.nodes||[]).length, 'sample', (ual.nodes||[]).slice(0,40).map(n=>n.name).join(', '));
console.log('UAL scenes', JSON.stringify(ual.scenes));
for(const f of fs.readdirSync('public/assets/characters')){
 const g=glbJson('public/assets/characters/'+f);
 console.log('\nCHAR', f, 'anims:', (g.animations||[]).map(a=>a.name).join(', ')||'none');
 console.log(' nodes:', (g.nodes||[]).map(n=>n.name).join(', ').slice(0,1500));
 console.log(' meshes:', (g.meshes||[]).map(m=>m.name).join(', '));
 console.log(' skins:', (g.skins||[]).map(s=>s.joints.length));
}
