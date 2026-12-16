import fs from 'fs';
for(const f of ['Superhero_Male_FullBody.gltf','Superhero_Female_FullBody.gltf','Hair_Long.gltf','Hair_Buns.gltf','Hair_Beard.gltf','Hair_SimpleParted.gltf','Hair_Buzzed.gltf','Hair_BuzzedFemale.gltf','Eyebrows_Regular.gltf','Eyebrows_Female.gltf']){
 const g=JSON.parse(fs.readFileSync('public/assets/basechars/'+f,'utf8'));
 console.log(f, 'images:', (g.images||[]).map(i=>i.uri).join(', '), '| nodes:', (g.nodes||[]).map(n=>n.name).slice(0,8).join(','));
}
