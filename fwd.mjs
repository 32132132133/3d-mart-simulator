import fs from 'fs';
import * as THREE from 'three';
const g=JSON.parse(fs.readFileSync('public/assets/basechars/Superhero_Male_FullBody.gltf','utf8'));
const nodes=g.nodes;
const parent={}; nodes.forEach((n,i)=>(n.children||[]).forEach(c=>parent[c]=i));
function local(n){ const m=new THREE.Matrix4(); const t=n.translation||[0,0,0], q=n.rotation||[0,0,0,1], s=n.scale||[1,1,1]; return m.compose(new THREE.Vector3(...t), new THREE.Quaternion(...q), new THREE.Vector3(...s)); }
function world(i){ let m=local(nodes[i]); let p=parent[i]; while(p!==undefined){ m.premultiply(local(nodes[p])); p=parent[p]; } return m; }
for(const name of ['Head','ball_l','ball_r','foot_l','hand_l','root','pelvis']){ const i=nodes.findIndex(n=>n.name===name); if(i>=0){ const p=new THREE.Vector3().setFromMatrixPosition(world(i)); console.log(name, p.toArray().map(x=>+x.toFixed(3))); } }
