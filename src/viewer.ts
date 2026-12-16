import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.setClearColor(0x334455);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(2.5, 2.0, 4.5);
camera.lookAt(0, 1, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2));
const dir = new THREE.DirectionalLight(0xffffff, 2.5);
dir.position.set(3, 6, 4);
dir.castShadow = true;
scene.add(dir);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x99aa99, roughness: 0.9 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const loader = new GLTFLoader();
const info = document.getElementById('info')!;

async function main() {
  const [ual, male, female, hair] = await Promise.all([
    loader.loadAsync('/assets/animations/UAL1.glb'),
    loader.loadAsync('/assets/basechars/Superhero_Male_FullBody.gltf'),
    loader.loadAsync('/assets/basechars/Superhero_Female_FullBody.gltf'),
    loader.loadAsync('/assets/basechars/Hair_Long.gltf'),
  ]);
  const clips = ual.animations;
  info.textContent = `clips: ${clips.length}\n` + clips.map((c) => c.name).join(', ');

  const chars: THREE.Object3D[] = [];
  for (const [gltf, x, tint] of [
    [male, -0.8, 0x4488ff],
    [female, 0.8, 0xff8866],
  ] as const) {
    const model = skeletonClone(gltf.scene) as THREE.Group;
    model.position.x = x;
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        const mesh = o as THREE.Mesh;
        mesh.material = (mesh.material as THREE.Material).clone();
        const m = mesh.material as THREE.MeshStandardMaterial;
        if (m.name === 'MI_Superhero_Male' || m.name === 'MI_Superhero_Female') m.color.setHex(tint);
      }
    });
    scene.add(model);
    chars.push(model);
    const box = new THREE.Box3().setFromObject(model);
    console.log('bbox', box.min.toArray(), box.max.toArray());
    const mixer = new THREE.AnimationMixer(model);
    const clip = THREE.AnimationClip.findByName(clips, 'Idle_Loop')!;
    const action = mixer.clipAction(clip);
    action.play();
    (model as any).__mixer = mixer;
    (model as any).__clips = clips;
  }

  // hair test on female
  const hairModel = skeletonClone(hair.scene) as THREE.Group;
  console.log('hair nodes', hairModel.children.map((c) => c.name));
  (chars[1] as any).__hair = hairModel;

  let t = 0;
  renderer.setAnimationLoop(() => {
    t += 1 / 60;
    for (const c of chars) (c as any).__mixer.update(1 / 60);
    renderer.render(scene, camera);
  });
  (window as any).__ready = true;
}
main().catch((e) => {
  info.textContent = 'ERR ' + e.message;
  console.error(e);
});
