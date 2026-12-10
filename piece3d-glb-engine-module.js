import { GLTFLoader } from "./GLTFLoader.js";

const THREE = window.THREE;
const loader = new GLTFLoader();
const imageCache = new Map();
const queue = [];
const queued = new WeakSet();
let renderer = null;
let observer = null;
let working = false;
let activeUrl = "";
let activeScene = null;
const persistentImagePrefix = "aiChessCompanionPieceImageCacheV1:";
function readPersistentImage(key){
 try{return localStorage.getItem(persistentImagePrefix+key)||"";}catch(error){return "";}
}
function savePersistentImage(key,data){
 try{localStorage.setItem(persistentImagePrefix+key,data);}catch(error){}
}

function showRoyalFallback(img,shape,type,side){
 if(shape!=="glb-4")return false;
 const glyphs={
  white:{k:"♔",q:"♕",r:"♖",b:"♗",n:"♘",p:"♙"},
  black:{k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"}
 };
 const symbol=(glyphs[side]||glyphs.black)[String(type).toLowerCase()]||"♟";
 if(img.parentElement&&img.parentElement.classList.contains("theme-hub-horse")){
  img.classList.add("piece-3d-fallback");
 }
 const fill=side==="white"?"#bfe8ff":"#77716e";
 const stroke=side==="white"?"#ffffff":"#211b19";
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text x="50" y="77" text-anchor="middle" font-family="DejaVu Sans,serif" font-size="78" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.8" paint-order="stroke">'+symbol+'</text></svg>';
 img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
 img.classList.add("piece-3d-fallback");
 return true;
}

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
  white:{k:"piece_king_white",q:"piece_queen_white",b:"piece_bishop_white_01",n:"piece_knight_white_01",r:"piece_rook_white_01",p:"piece_pawn_white_01"},
  black:{k:"piece_king_black",q:"piece_queen_black",b:"piece_bishop_black_01",n:"piece_knight_black_01",r:"piece_rook_black_01",p:"piece_pawn_black_01"}
 },
 "glb-6": {
  url:"./Source-6(1).glb", tint:true,
  white:{k:"chesspiece_king_Cylinder012",q:"chesspiece_queen_Cylinder013",b:"White_Bishop002_Cylinder011",n:"chesspiece_knight002_Cylinder009",r:"chesspiece_rook002_Cylinder008",p:"White_Pawn008_Cylinder010"},
  black:{k:"chesspiece_king001_Cylinder002",q:"chesspiece_queen001_Cylinder005",b:"White_Bishop_Cylinder001",n:"chesspiece_knight000_Cylinder006",r:"chesspiece_rook000_Cylinder007",p:"White_Pawn_Cylinder"}
 },
 "glb-10": {
  url:"./Source-10(1).glb", tint:true,
  white:{k:"Knig_default_0",q:"Queen_default_0",b:"Bishop_default_0",n:"Knight_default_0",r:"Rook_default_0",p:"Pawn_default_0"},
  black:{k:"Knig_default_0",q:"Queen_default_0",b:"Bishop_default_0",n:"Knight_default_0",r:"Rook_default_0",p:"Pawn_default_0"}
 }
};

const zip8Names = {k:{white:"01_king_light.glb",black:"02_king_dark.glb"},q:{white:"03_queen_light.glb",black:"04_queen_dark.glb"},b:{white:"05_bishop_light.glb",black:"06_bishop_dark.glb"},n:{white:"07_knight_light.glb",black:"08_knight_dark.glb"},r:{white:"09_rook_light.glb",black:"10_rook_dark.glb"},p:{white:"11_pawn_light.glb",black:"12_pawn_dark.glb"}};

function getConfig(shape,type,side){
 const map=nodeMaps[shape];
 if(map){
  const spec=map[side][type];
  return {url:map.url,spec,tint:!!map.tint,rotateX:map.rotateX||0,fullScene:false};
 }
 if(shape==="glb-8"){
  const suffix=side==="white"?"light":"dark";
  return {url:"./"+zip8Names[type][side],fullScene:true};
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
 if(activeUrl===url&&activeScene)return activeScene;
 disposeScene(activeScene);
 activeScene=null;
 activeUrl="";
 const gltf=await loader.loadAsync(url);
 activeScene=gltf.scene;
 activeScene.updateMatrixWorld(true);
 activeUrl=url;
 return activeScene;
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
  if(!nodes.length){const names=[];scene.traverse(object=>{if(object.name)names.push(object.name)});console.warn("GLB scene node diagnostic:",config.url,names.slice(0,120));throw new Error("Model GLB tidak memiliki node: "+config.spec);}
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

function projectedMetrics(group){
 group.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(group),center=bounds.getCenter(new THREE.Vector3());
 const camera=new THREE.OrthographicCamera(-1,1,1,-1,0.01,40);
 camera.position.set(center.x+3.8,center.y+3.225,center.z+6.2);
 camera.lookAt(center);camera.updateMatrixWorld(true);
 const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
 const up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
 let maxExtent=0;
 for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
  const offset=new THREE.Vector3(x,y,z).sub(center);
  maxExtent=Math.max(maxExtent,Math.abs(offset.dot(right)),Math.abs(offset.dot(up)));
 }
 return {center,maxExtent,halfExtent:maxExtent*1.12};
}
const rookFrameCache=new Map();
async function getRookFrame(shape,side){
 const key=shape+":"+side;
 if(rookFrameCache.has(key))return rookFrameCache.get(key);
 const config=getConfig(shape,"r",side);
 if(!config)throw new Error("Acuan Rook GLB tidak tersedia: "+shape);
 config.type="r";
 const source=await loadScene(config.url);
 const group=createPieceGroup(source,config,side);
 const frame=projectedMetrics(group);
 group.traverse(object=>{
  if(object.material){
   const list=Array.isArray(object.material)?object.material:[object.material];
   list.forEach(material=>material.dispose());
  }
 });
 group.clear();
 rookFrameCache.set(key,frame);
 return frame;
}
function renderSceneFor(group,rookFrame){
 group.updateMatrixWorld(true);
 let frame=projectedMetrics(group);
 if(rookFrame){
  group.scale.multiplyScalar(rookFrame.maxExtent/frame.maxExtent);
  group.updateMatrixWorld(true);
  frame=projectedMetrics(group);
 }
 const scene=new THREE.Scene();
 scene.add(new THREE.HemisphereLight(0xf5f7ff,0x55483a,2.1));
 const key=new THREE.DirectionalLight(0xffffff,3.1);key.position.set(4,7,6);scene.add(key);
 const fill=new THREE.DirectionalLight(0x9bc9f0,1.25);fill.position.set(-5,3,-3);scene.add(fill);
 const rim=new THREE.PointLight(0xffe3b8,1.05,10);rim.position.set(-2,4,4);scene.add(rim);
 scene.add(group);
 const camera=new THREE.OrthographicCamera(-1,1,1,-1,0.01,40);
 camera.position.set(frame.center.x+3.8,frame.center.y+3.225,frame.center.z+6.2);
 camera.lookAt(frame.center);
 const halfExtent=rookFrame?rookFrame.halfExtent:frame.halfExtent;
 camera.left=-halfExtent;camera.right=halfExtent;camera.top=halfExtent;camera.bottom=-halfExtent;
 camera.updateProjectionMatrix();
 return {scene,camera};
}

async function renderImage(img){
 if(!img||!img.isConnected)return;
 const shape=img.dataset.pieceShape||"";
 const type=(img.dataset.pieceType||"p").toLowerCase();
 const side=img.dataset.pieceSide||"white";
 const key=[shape,type,side,shape==="glb-4"?"royal-heritage-preview-map-15":""].filter(Boolean).join(":");
 if(imageCache.has(key)){img.src=imageCache.get(key);img.classList.add("piece-3d-ready");return;}
 const persisted=readPersistentImage(key);
 if(persisted){imageCache.set(key,persisted);img.src=persisted;img.classList.add("piece-3d-ready");return;}
 const config=getConfig(shape,type,side);
 if(!config)return;
 if(!ensureRenderer()){showRoyalFallback(img,shape,type,side);return;}
 config.type=type;
 try{
  const rookFrame=type==="r"?null:await getRookFrame(shape,side);
  const source=await loadScene(config.url);
  if(!img.isConnected)return;
  const group=createPieceGroup(source,config,side);
  const model=renderSceneFor(group,rookFrame);
  renderer.render(model.scene,model.camera);
  const data=renderer.domElement.toDataURL("image/png");
  imageCache.set(key,data);
  savePersistentImage(key,data);
  img.src=data;
  img.classList.add("piece-3d-ready");
  model.scene.remove(group);
  group.traverse(object=>{
   if(object.material){
    const list=Array.isArray(object.material)?object.material:[object.material];
    list.forEach(material=>material.dispose());
   }
  });
 }catch(error){
  console.warn("GLB piece fallback:",shape,type,side,error);
  if(!showRoyalFallback(img,shape,type,side))img.classList.add("piece-3d-fallback");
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
 if(img.dataset.piecePriority==="high"||img.dataset.pieceShape==="glb-4")queue.unshift(img);else queue.push(img);
 pump();
}

function mount(img){
 if(!img)return;
 const shape=img.dataset.pieceShape||"";
 const key=[shape,img.dataset.pieceType||"p",img.dataset.pieceSide||"white",shape==="glb-4"?"royal-heritage-preview-map-15":""].filter(Boolean).join(":");
 if(imageCache.has(key)){img.src=imageCache.get(key);img.classList.add("piece-3d-ready");return;}
 const persisted=readPersistentImage(key);
 if(persisted){imageCache.set(key,persisted);img.src=persisted;img.classList.add("piece-3d-ready");return;}
 if(!img.isConnected){const raf=window.requestAnimationFrame||((fn)=>setTimeout(fn,16));raf(()=>{if(img.isConnected)mount(img);});return;}
 if(!ensureRenderer()){showRoyalFallback(img,shape,(img.dataset.pieceType||"p").toLowerCase(),img.dataset.pieceSide||"white");return;}
 if(shape==="glb-4"||img.dataset.piecePriority==="high"){enqueue(img);return;}
 if(!observer&&"IntersectionObserver" in window){
  observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(entry.isIntersecting){observer.unobserve(entry.target);enqueue(entry.target);}
  }),{root:null,rootMargin:"140px",threshold:0.01});
 }
 if(observer)observer.observe(img);else enqueue(img);
}

function clearCache(){
 imageCache.clear();
 disposeScene(activeScene);
 activeScene=null;
 activeUrl="";
}

export { mount, clearCache };
