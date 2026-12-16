import fs from 'fs';
const g=JSON.parse(fs.readFileSync('public/assets/basechars/Superhero_Male_FullBody.gltf','utf8'));
console.log('nodes', g.nodes.map(n=>n.name).join(', '));
console.log('meshes', (g.meshes||[]).map(m=>m.name));
console.log('materials', JSON.stringify(g.materials,null,1).slice(0,1200));
console.log('images', g.images);
console.log('skins', (g.skins||[]).map(s=>({joints:s.joints.length, skeleton:s.skeleton})));
const gf=JSON.parse(fs.readFileSync('public/assets/basechars/Superhero_Female_FullBody.gltf','utf8'));
console.log('F nodes', gf.nodes.map(n=>n.name).join(', '));
console.log('F materials', JSON.stringify(gf.materials).slice(0,800));
// UAL hierarchy + node translation of key bones
const b=fs.readFileSync('public/assets/animations/UAL1.glb'); const len=b.readUInt32LE(12); const ual=JSON.parse(b.slice(20,20+len).toString('utf8'));
const byName=Object.fromEntries(ual.nodes.map((n,i)=>[n.name,i]));
console.log('UAL root children', ual.nodes[ual.scenes[0].nodes[0]]);
for(const n of ['Hips','Spine','Spine1','Spine2','Neck','Head','clavicle_l','upperarm_l','lowerarm_l','hand_l','thigh_l','calf_l','foot_l','Root']){ const i=byName[n]; console.log('UAL',n, i===undefined?'MISSING':JSON.stringify({t:ual.nodes[i].translation,r:ual.nodes[i].rotation,s:ual.nodes[i].scale,children:(ual.nodes[i].children||[]).map(c=>ual.nodes[c].name)})); }
const names=Object.keys(byName); console.log('UAL all nodes', names.join(', '));
