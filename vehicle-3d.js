import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MeshoptDecoder } from "./vendor/ui/vendor/meshoptimizer/meshopt_decoder_reference.js";

const root=document.getElementById("sevex3d");
if(root){
 const canvas=root.querySelector("canvas");
 const status=root.querySelector("[data-3d-status]");
 const input=root.querySelector("#model3dFile");
 const color=root.querySelector("#model3dColor");
 const partList=root.querySelector("#model3dParts");
 const reset=root.querySelector("#model3dReset");
 let renderer,scene,camera,controls,model,currentUrl=null,originalMaterials=[];
 try{
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.1;
  scene=new THREE.Scene();scene.background=new THREE.Color("#10151d");
  camera=new THREE.PerspectiveCamera(42,1,.01,10000);camera.position.set(4,3,5);
  controls=new OrbitControls(camera,canvas);controls.enableDamping=true;
  scene.add(new THREE.HemisphereLight(0xdceaff,0x29313d,2.1));
  const key=new THREE.DirectionalLight(0xffffff,3.2);key.position.set(4,7,5);scene.add(key);
  const fill=new THREE.DirectionalLight(0x8db8ff,1.3);fill.position.set(-5,2,-4);scene.add(fill);
  const floor=new THREE.Mesh(new THREE.CircleGeometry(5,64),new THREE.MeshStandardMaterial({color:0x171e27,roughness:.88}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.02;scene.add(floor);
  const grid=new THREE.GridHelper(10,20,0x34404e,0x202a35);grid.position.y=-.01;scene.add(grid);
  const resize=()=>{const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};
  new ResizeObserver(resize).observe(canvas);resize();
  const loop=()=>{controls.update();renderer.render(scene,camera);requestAnimationFrame(loop)};loop();
  const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
  const frame=obj=>{const box=new THREE.Box3().setFromObject(obj);const size=box.getSize(new THREE.Vector3());const center=box.getCenter(new THREE.Vector3());obj.position.sub(center);const span=Math.max(size.x,size.y,size.z)||1;camera.position.set(span*1.7,span*1.05,span*1.8);camera.near=span/1000;camera.far=span*100;camera.updateProjectionMatrix();controls.target.set(0,0,0);controls.minDistance=span*.25;controls.maxDistance=span*8;controls.update();floor.scale.setScalar(Math.max(1,span*.7));grid.scale.setScalar(Math.max(1,span*.7))};
  const paint=hex=>{if(!model)return;model.traverse(o=>{if(!o.isMesh||!o.material)return;const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{if(m.color){if(!m.userData.sevexOriginal)m.userData.sevexOriginal=m.color.clone();m.color.set(hex)}})})};
  const showParts=()=>{partList.innerHTML="";if(!model)return;const meshes=[];model.traverse(o=>{if(o.isMesh)meshes.push(o)});meshes.slice(0,250).forEach((o,i)=>{const label=document.createElement("label");label.className="sevex-part";const cb=document.createElement("input");cb.type="checkbox";cb.checked=o.visible;cb.addEventListener("change",()=>o.visible=cb.checked);const name=document.createElement("span");name.textContent=(o.name||"Mesh "+(i+1)).slice(0,90);label.append(cb,name);partList.append(label)});status.textContent="Modello caricato · "+meshes.length+" mesh rilevate. Puoi nascondere/mostrare le mesh e cambiare il colore."};
  input.addEventListener("change",async()=>{const file=input.files?.[0];if(!file)return;if(!/\.glb$/i.test(file.name)){status.textContent="Seleziona un modello GLB.";return}if(currentUrl)URL.revokeObjectURL(currentUrl);currentUrl=URL.createObjectURL(file);status.textContent="Caricamento modello 3D…";try{const gltf=await loader.loadAsync(currentUrl);if(model)scene.remove(model);model=gltf.scene;scene.add(model);frame(model);showParts();color.disabled=false;reset.disabled=false}catch(e){status.textContent="Impossibile leggere questo GLB: "+(e?.message||"formato non supportato")}}); 
  color.addEventListener("input",()=>paint(color.value));
  reset.addEventListener("click",()=>{if(!model)return;model.traverse(o=>{if(o.isMesh)o.visible=true;if(o.isMesh&&o.material){const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{if(m.userData.sevexOriginal)m.color.copy(m.userData.sevexOriginal)})}});color.value="#ffffff";showParts()});
  status.textContent="Visualizzatore 3D pronto. Importa un file GLB per vedere il veicolo.";
 }catch(e){status.textContent="WebGL non disponibile su questo dispositivo o browser."}
}
