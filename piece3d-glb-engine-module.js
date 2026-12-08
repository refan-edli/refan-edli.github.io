import { GLTFLoader } from "./GLTFLoader.js";

const THREE = window.THREE;
const loader = new GLTFLoader();
const imageCache = new Map();
const queue = [];
const queued = new WeakSet();
let renderer = null;
let observer = null;
let working = false;
const sceneCache = new Map();
const sceneLoads = new Map();

const typeNames = { k:"king", q:"queen", r:"rook", b:"bishop", n:"knight", p:"pawn" };
const targetHeights = { k:2.4, q:2.4, b:2.4, n:2.4, r:2.4, p:2.4 };

const nodeMaps = {
 "glb-4": {
  url:"./Source-4(1).glb",
  white:{k:"Sphere.005_White_0",q:"Sphere.006_White_0",b:"Plane.001_White_0",n:"Sphere.007_White_0",r:"Sphere.008_White_0",p:"Sphere.009_White_0"},
  black:{k:"Sphere.032_Black_0",q:"Sphere.031_Black_0",b:"Plane.004_Black_0",n:"Sphere.030_Black_0",r:"Sphere.029_Black_0",p:"Sphere.021_Black_0"}
 },
 "glb-5": {
  url:"./Source-5(1).glb",
  white:{k:"piece_king_white",q:"piece_queen_white",b:"prefix:piece_bishop_white_01",n:"piece_knight_white_01",r:"piece_rook_white_01",p:"piece_pawn_white_01"},
  black:{k:"piece_king_black",q:"piece_queen_black",b:"prefix:piece_bishop_black_01",n:"piece_knight_black_01",r:"piece_rook_black_01",p:"piece_pawn_black_01"}
 },
 "glb-6": {
  url:"./Source-6(1).glb", tint:true,
  white:{k:"chesspiece_king_Cylinder.012",q:"chesspiece_queen_Cylinder.013",b:"White_Bishop.002_Cylinder.011",n:"chesspiece_knight.002_Cylinder.009",r:"chesspiece_rook.002_Cylinder.008",p:"White_Pawn.008_Cylinder.010"},
  black:{k:"chesspiece_king.001_Cylinder.002",q:"chesspiece_queen.001_Cylinder.005",b:"White_Bishop_Cylinder.001",n:"chesspiece_knight.000_Cylinder.006",r:"chesspiece_rook.000_Cylinder.007",p:"White_Pawn_Cylinder"}
 },
 "glb-10": {
  url:"./Source-10(1).glb", tint:true,
  white:{k:"Knig_default_0",q:"Queen_default_0",b:"Bishop_default_0",n:"Knight_default_0",r:"Rook_default_0",p:"Pawn_default_0"},
  black:{k:"Knig_default_0",q:"Queen_default_0",b:"Bishop_default_0",n:"Knight_default_0",r:"Rook_default_0",p:"Pawn_default_0"}
 }
};

const zip8Names = {k:"01_king",q:"03_queen",b:"05_bishop",n:"07_knight",r:"09_rook",p:"11_pawn"};

function getConfig(shape,type,side){
 const map=nodeMaps[shape];
 if(map){
  const spec=map[side][type];
  return {url:map.url,spec,tint:!!map.tint,rotateX:map.rotateX||0,fullScene:false};
 }
 if(shape==="glb-8"){
  const suffix=side==="white"?"light":"dark";
  return {url:"./"+zip8Names[type]+"_"+suffix+".glb",fullScene:true};
 }
 if(shape==="glb-9"){
  const suffix=side==="white"?"blue":"orange";
  return {url:"./"+typeNames[type]+"-"+suffix+".glb",fullScene:true};
 }
 return null;
}

function ensureRenderer(){
 if(renderer)return true;
 if(!THREE || !THREE.WebGLRenderer)return false;
 try{
  const canvas=document.createElement("canvas");
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:"low-power"});
  renderer.setPixelRatio(1);
  renderer.setSize(144,144,false);
  renderer.setClearColor(0x000000,0);
  if("outputColorSpace" in renderer)renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  return true;
 }catch(error){
  console.warn("GLB renderer unavailable:",error);
  return false;
 }
}

function disposeScene(root){
 if(!root)return;
 const geometries=new Set(),materials=new Set(),textures=new Set();
 root.traverse(object=>{
  if(object.geometry)geometries.add(object.geometry);
  if(object.material){
   const list=Array.isArray(object.material)?object.material:[object.material];
   list.forEach(material=>{
    materials.add(material);
    for(const value of Object.values(material)){
     if(value&&value.isTexture)textures.add(value);
    }
   });
  }
 });
 textures.forEach(texture=>texture.dispose());
 materials.forEach(material=>material.dispose());
 geometries.forEach(geometry=>geometry.dispose());
}

async function loadScene(url){
 if(sceneCache.has(url))return sceneCache.get(url);
 if(sceneLoads.has(url))return sceneLoads.get(url);
 const loading=loader.loadAsync(url).then(gltf=>{
  const scene=gltf.scene;
  scene.updateMatrixWorld(true);
  sceneCache.set(url,scene);
  sceneLoads.delete(url);
  return scene;
 }).catch(error=>{
  sceneLoads.delete(url);
  throw error;
 });
 sceneLoads.set(url,loading);
 return loading;
}

function findNodes(scene,spec){
 const found=[];
 if(spec.startsWith("prefix:")){
  const prefix=spec.slice(7);
  scene.traverse(object=>{if(object.name&&object.name.startsWith(prefix)&&object.isMesh)found.push(object);});
 }else{
  const node=scene.getObjectByName(spec);
  if(node)found.push(node);
 }
 return found;
}

function cloneNodeWithWorldTransform(node){
 node.updateWorldMatrix(true,false);
 const clone=node.clone(true);
 clone.matrixAutoUpdate=false;
 clone.matrix.copy(node.matrixWorld);
 return clone;
}

function cloneMaterials(root,tint){
 root.traverse(object=>{
  if(!object.isMesh||!object.material)return;
  const list=Array.isArray(object.material)?object.material:[object.material];
  const copies=list.map(material=>{
   const copy=material.clone();
   if(tint&&copy.color)copy.color.setHex(tint);
   return copy;
  });
  object.material=Array.isArray(object.material)?copies:copies[0];
 });
}

function createPieceGroup(scene,config,side){
 let group;
 if(config.fullScene){
  group=scene.clone(true);
 }else{
  group=new THREE.Group();
  const nodes=findNodes(scene,config.spec);
  if(!nodes.length)throw new Error("Model GLB tidak memiliki node: "+config.spec);
  nodes.forEach(node=>group.add(cloneNodeWithWorldTransform(node)));
 }
 if(config.rotateX)group.rotation.x=config.rotateX;
 cloneMaterials(group,config.tint?(side==="white"?0xe9e7e1:0x292d35):null);
 group.updateMatrixWorld(true);
 const initialBox=new THREE.Box3().setFromObject(group);
 const initialSize=initialBox.getSize(new THREE.Vector3());
 if(!Number.isFinite(initialSize.y)||initialSize.y<0.00001)throw new Error("Ukuran model GLB tidak valid");
 group.scale.setScalar(targetHeights[config.type]/initialSize.y);
 group.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(group);
 const center=box.getCenter(new THREE.Vector3());
 group.position.x-=center.x;
 group.position.y-=box.min.y;
 group.position.z-=center.z;
 group.updateMatrixWorld(true);
 return group;
}

function renderSceneFor(group){
 const scene=new THREE.Scene();
 scene.add(new THREE.HemisphereLight(0xf5f7ff,0x55483a,2.1));
 const key=new THREE.DirectionalLight(0xffffff,3.1);key.position.set(4,7,6);scene.add(key);
 const fill=new THREE.DirectionalLight(0x9bc9f0,1.25);fill.position.set(-5,3,-3);scene.add(fill);
 const rim=new THREE.PointLight(0xffe3b8,1.05,10);rim.position.set(-2,4,4);scene.add(rim);
 scene.add(group);
 const camera=new THREE.OrthographicCamera(-1.24,1.24,1.24,-1.24,0.01,40);
 camera.position.set(3.8,4.5,6.2);
 camera.lookAt(0,1.275,0);
 return {scene,camera};
}

function isCurrentImage(img){
 const parent=img&&img.parentElement;
 return !!(parent&&parent.dataset.pieceRenderToken===img.dataset.pieceRenderToken);
}
function commitImage(img,data){
 if(!img||!img.isConnected||!isCurrentImage(img))return;
 img.src=data;
 img.classList.remove("piece-glb-pending");
 img.classList.add("piece-3d-ready");
 img.style.opacity="1";
 const parent=img.parentElement;
 Array.from(parent.childNodes).forEach(node=>{if(node!==img)node.remove();});
}
async function renderImage(img){
 if(!img||!img.isConnected)return;
 const shape=img.dataset.pieceShape||"";
 const type=(img.dataset.pieceType||"p").toLowerCase();
 const side=img.dataset.pieceSide||"white";
 const key=[shape,type,side].join(":");
 if(imageCache.has(key)){commitImage(img,imageCache.get(key));return;}
 const config=getConfig(shape,type,side);
 if(!config||!ensureRenderer()){img.remove();return;}
 config.type=type;
 try{
  const source=await loadScene(config.url);
  if(!img.isConnected||!isCurrentImage(img))return;
  const group=createPieceGroup(source,config,side);
  const model=renderSceneFor(group);
  renderer.render(model.scene,model.camera);
  const data=renderer.domElement.toDataURL("image/png");
  imageCache.set(key,data);
  commitImage(img,data);
  model.scene.remove(group);
  group.traverse(object=>{
   if(object.material){
    const list=Array.isArray(object.material)?object.material:[object.material];
    list.forEach(material=>material.dispose());
   }
  });
 }catch(error){
  console.warn("GLB piece fallback:",shape,type,side,error);
  if(isCurrentImage(img))img.remove();
 }
}
async function pump(){
 if(working)return;
 working=true;
 while(queue.length){
  const img=queue.shift();
  await renderImage(img);
 }
 working=false;
}

function enqueue(img){
 if(!img||queued.has(img))return;
 if(!img.isConnected){
  const raf=window.requestAnimationFrame||((fn)=>setTimeout(fn,16));
  raf(()=>enqueue(img));
  return;
 }
 queued.add(img);
 queue.push(img);
 pump();
}

function mount(img){
 if(!img)return;
 const key=[img.dataset.pieceShape||"",img.dataset.pieceType||"p",img.dataset.pieceSide||"white"].join(":");
 if(imageCache.has(key)){commitImage(img,imageCache.get(key));return;}
 if(!img.isConnected){const raf=window.requestAnimationFrame||((fn)=>setTimeout(fn,16));raf(()=>{if(img.isConnected)mount(img);});return;}
 if(!ensureRenderer()){img.remove();return;}
 if(!observer&&"IntersectionObserver" in window){
  observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(entry.isIntersecting){observer.unobserve(entry.target);enqueue(entry.target);}
  }),{root:null,rootMargin:"140px",threshold:0.01});
 }
 if(observer)observer.observe(img);else enqueue(img);
}
function clearCache(){
 imageCache.clear();
 sceneCache.forEach(scene=>disposeScene(scene));
 sceneCache.clear();
 sceneLoads.clear();
}

export { mount, clearCache };
