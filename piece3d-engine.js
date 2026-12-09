/* Original procedural 3D chess-piece renderer. Meshes are generated locally with Three.js. */
(function(){
"use strict";
const cache=new Map(),rookFrameCache=new Map(),queue=[],queued=new WeakSet();
const persistentImagePrefix="aiChessCompanionPieceImageCacheV1:";
function readPersistentImage(key){try{return localStorage.getItem(persistentImagePrefix+key)||"";}catch(e){return "";}}
function savePersistentImage(key,data){try{localStorage.setItem(persistentImagePrefix+key,data);}catch(e){}}
let renderer=null,observer=null,working=false,failed=false;
const styles={
 classic:{segments:48,profile:"classic",metal:.14,rough:.27,white:"#e8e1d4",black:"#373b43",accent:"#c7b58e"},
 neo:{segments:12,profile:"neo",metal:.86,rough:.18,white:"#dcebf7",black:"#243448",accent:"#70c8e8"},
 royal:{segments:40,profile:"royal",metal:.78,rough:.2,white:"#fff0c3",black:"#49301c",accent:"#d8a63e"},
 wood:{segments:28,profile:"wood",metal:.02,rough:.4,white:"#e7c18c",black:"#704326",accent:"#a66d39"},
 marble:{segments:40,profile:"marble",metal:.08,rough:.23,white:"#eeeae2",black:"#55565b",accent:"#a9aeb5"},
 obsidian:{segments:9,profile:"obsidian",metal:.58,rough:.16,white:"#c6d2df",black:"#171c29",accent:"#7c8ba4"},
 ocean:{segments:36,profile:"ocean",metal:.34,rough:.2,white:"#d7f5f7",black:"#14506a",accent:"#5fc5d3"},
 ivory:{segments:32,profile:"ivory",metal:.03,rough:.3,white:"#f4e9d0",black:"#695a48",accent:"#c5a77b"},
 titanium:{segments:16,profile:"titanium",metal:.9,rough:.24,white:"#dce4eb",black:"#394654",accent:"#8da9c2"}
};
const profileSets={
 classic:[[.0,.06],[.43,.06],[.48,.12],[.48,.2],[.4,.25],[.31,.31],[.25,.43],[.22,.62],[.25,.77],[.31,.86],[.31,.94]],
 neo:[[0,.05],[.44,.05],[.5,.13],[.42,.2],[.33,.29],[.24,.4],[.18,.65],[.26,.78],[.34,.88],[.28,.97]],
 royal:[[0,.05],[.48,.05],[.51,.14],[.4,.21],[.34,.29],[.27,.4],[.23,.62],[.3,.76],[.39,.83],[.34,.93],[.42,1.02]],
 wood:[[0,.05],[.46,.05],[.5,.13],[.43,.22],[.35,.31],[.28,.45],[.22,.63],[.27,.77],[.34,.88],[.3,.98]],
 marble:[[0,.05],[.44,.05],[.49,.12],[.41,.2],[.34,.28],[.29,.4],[.25,.58],[.23,.72],[.29,.83],[.36,.91]],
 obsidian:[[0,.05],[.48,.05],[.48,.14],[.38,.22],[.31,.31],[.22,.42],[.18,.62],[.29,.75],[.35,.86],[.3,.96]],
 ocean:[[0,.05],[.46,.05],[.5,.13],[.43,.2],[.35,.28],[.27,.4],[.2,.57],[.25,.69],[.33,.8],[.29,.91],[.36,.99]],
 ivory:[[0,.05],[.45,.05],[.49,.13],[.4,.2],[.33,.3],[.26,.43],[.23,.62],[.28,.76],[.34,.86],[.31,.96]],
 titanium:[[0,.05],[.48,.05],[.5,.12],[.42,.18],[.34,.27],[.25,.38],[.2,.56],[.27,.68],[.35,.78],[.32,.9],[.38,.98]]
};
function initRenderer(){
 if(renderer)return true;
 if(failed||!window.THREE)return false;
 try{
  const canvas=document.createElement("canvas");
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:"low-power"});
  renderer.setPixelRatio(1);renderer.setSize(192,192,false);
  renderer.setClearColor(0x000000,0);
  if("outputColorSpace" in renderer)renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
  return true;
 }catch(e){failed=true;return false;}
}
function material(color,style,side,metalOverride){
 return new THREE.MeshPhysicalMaterial({
  color,metalness:metalOverride===undefined?style.metal:metalOverride,
  roughness:style.rough,clearcoat:style.profile==="wood"?.18:.7,
  clearcoatRoughness:.22,flatShading:style.profile==="obsidian"||style.profile==="neo"
 });
}
function addMesh(group,geometry,mat,pos){
 const m=new THREE.Mesh(geometry,mat);if(pos)m.position.set(pos[0],pos[1],pos[2]);m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
}
function lathe(group,points,style,mat){
 const pts=points.map(p=>new THREE.Vector2(p[0],p[1]));
 return addMesh(group,new THREE.LatheGeometry(pts,style.segments),mat);
}
function torus(group,r,y,t,mat,segments){
 const m=addMesh(group,new THREE.TorusGeometry(r,t,8,segments||32),mat,[0,y,0]);m.rotation.x=Math.PI/2;return m;
}
function makeProfile(type,style){
 const profiles={
  P:[[0,.06],[.43,.06],[.48,.12],[.43,.2],[.29,.27],[.19,.36],[.16,.52],[.18,.7],[.25,.79]],
  R:[[0,.06],[.45,.06],[.49,.13],[.46,.2],[.39,.25],[.36,.34],[.36,.72],[.4,.79],[.46,.86],[.46,.94]],
  B:[[0,.06],[.43,.06],[.47,.13],[.39,.2],[.28,.27],[.22,.38],[.18,.55],[.15,.72],[.1,.86],[.04,.98],[0,1.02]],
  Q:[[0,.06],[.45,.06],[.49,.13],[.42,.2],[.31,.28],[.23,.4],[.2,.57],[.24,.7],[.34,.79],[.39,.9],[.31,.98]],
  K:[[0,.06],[.47,.06],[.51,.14],[.43,.22],[.34,.29],[.28,.4],[.26,.56],[.3,.68],[.4,.77],[.45,.88],[.37,.98]],
  N:[[0,.06],[.44,.06],[.49,.13],[.44,.2],[.35,.26],[.27,.34],[.23,.48],[.25,.62],[.31,.73],[.3,.82]]
 };
 const base=profiles[type]||profiles.P;
 const styleIndex=Object.keys(styles).indexOf(style.profile);
 const styleWidth=style.profile==="neo"||style.profile==="obsidian"?.96:
  style.profile==="royal"||style.profile==="wood"?1.035:1;
 const height=type==="K"?1.04:type==="Q"?1.01:type==="B"?1.03:type==="R"?.96:type==="N"?.91:.88;
 return base.map(([r,y],i)=>{
  const shoulder=(y>.68&&type!=="P"&&type!=="N")?1.025:1;
  const facet=(style.profile==="neo"||style.profile==="titanium")&&i>1&&i<base.length-1?.985:1;
  return [r*styleWidth*shoulder*facet,y*height];
 });
}
function addKnight(group,bodyMat,accentMat,style){
 const shape=new THREE.Shape();
 shape.moveTo(-.3,-.43);shape.bezierCurveTo(-.52,-.2,-.48,.13,-.28,.32);
 shape.lineTo(-.18,.64);shape.lineTo(.02,.43);shape.bezierCurveTo(.24,.43,.43,.25,.4,.06);
 shape.lineTo(.22,-.06);shape.lineTo(.43,-.24);shape.lineTo(.13,-.32);
 shape.bezierCurveTo(.02,-.42,-.16,-.46,-.3,-.43);
 const geo=new THREE.ExtrudeGeometry(shape,{depth:.2,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.055,bevelThickness:.05,curveSegments:10});
 const horse=addMesh(group,geo,bodyMat,[0,1.05,-.1]);horse.rotation.y=-.12;
 const eyeMat=new THREE.MeshStandardMaterial({color:style.profile==="wood"?"#2b160c":"#10131a",metalness:.25,roughness:.25});
 addMesh(group,new THREE.SphereGeometry(.045,12,10),eyeMat,[.19,1.55,.13]);
 if(style.profile==="ocean"||style.profile==="royal"||style.profile==="obsidian"){
  for(let i=0;i<3;i++){
   const fin=addMesh(group,new THREE.ConeGeometry(.095,.3,style.segments<20?5:10),accentMat,[-.22-i*.04,1.54-i*.17,-.02]);
   fin.rotation.z=-.42;
  }
 }else{
  const mane=addMesh(group,new THREE.BoxGeometry(.13,.52,.13),accentMat,[-.32,1.37,-.02]);mane.rotation.z=-.18;
 }
}
function addTop(group,type,bodyMat,accentMat,style){
 if(type==="N"){addKnight(group,bodyMat,accentMat,style);return;}
 if(type==="K"){
  lathe(group,[[0,1.08],[.19,1.08],[.2,1.17],[.13,1.23],[.1,1.36],[.14,1.42]],style,bodyMat);
  addMesh(group,new THREE.BoxGeometry(.13,.55,.13),accentMat,[0,1.67,0]);
  addMesh(group,new THREE.BoxGeometry(.43,.13,.13),accentMat,[0,1.76,0]);
  addMesh(group,new THREE.SphereGeometry(.075,16,12),accentMat,[0,1.98,0]);
  return;
 }
 if(type==="Q"){
  lathe(group,[[0,1.06],[.24,1.06],[.29,1.15],[.24,1.25],[.2,1.35]],style,bodyMat);
  const count=style.profile==="neo"?6:7;
  for(let i=0;i<count;i++){
   const a=i*Math.PI*2/count;
   const spike=addMesh(group,new THREE.ConeGeometry(.075,.28,style.segments<20?5:12),accentMat,[Math.cos(a)*.25,1.48,Math.sin(a)*.25]);
   spike.rotation.z=-Math.cos(a)*.28;spike.rotation.x=Math.sin(a)*.28;
   addMesh(group,new THREE.SphereGeometry(.065,12,10),accentMat,[Math.cos(a)*.25,1.62,Math.sin(a)*.25]);
  }
  addMesh(group,new THREE.SphereGeometry(.11,18,14),accentMat,[0,1.53,0]);
  return;
 }
 if(type==="R"){
  const tower=addMesh(group,new THREE.CylinderGeometry(.29,.31,.43,style.segments),bodyMat,[0,1.23,0]);
  const n=style.profile==="neo"||style.profile==="titanium"?6:8;
  for(let i=0;i<n;i++){
   const a=i*Math.PI*2/n;
   const b=addMesh(group,new THREE.BoxGeometry(.16,.2,.16),accentMat,[Math.cos(a)*.24,1.53,Math.sin(a)*.24]);
   b.rotation.y=-a;
  }
  torus(group,.3,1.45,.035,accentMat,style.segments);
  return;
 }
 if(type==="B"){
  lathe(group,[[0,1.05],[.22,1.05],[.26,1.16],[.17,1.28],[.12,1.43],[.03,1.75],[0,1.78]],style,bodyMat);
  const cut=addMesh(group,new THREE.TorusGeometry(.18,.028,7,28),accentMat,[0,1.4,0]);cut.rotation.x=Math.PI/2;cut.rotation.z=.55;
  addMesh(group,new THREE.SphereGeometry(.07,14,12),accentMat,[0,1.78,0]);
  return;
 }
 if(type==="P"){
  lathe(group,[[0,1.02],[.18,1.02],[.2,1.12],[.13,1.24],[.12,1.37]],style,bodyMat);
  addMesh(group,new THREE.SphereGeometry(.235,style.segments,Math.max(8,Math.floor(style.segments*.65))),bodyMat,[0,1.62,0]);
  return;
 }
}
function buildScene(type,shape,side){
 const style=styles[shape]||styles.classic,white=side==="white";
 const mainColor=white?style.white:style.black;
 const accentColor=white?style.accent:(shape==="wood"?"#bd8a52":style.accent);
 const bodyMat=material(mainColor,style,side);
 const accentMat=material(accentColor,{...style,roughness:Math.max(.15,style.rough-.04)},side,Math.min(.95,style.metal+.18));
 const darkMat=material(white?"#8d8a84":"#111720",{...style,rough:.34},side,style.metal*.5);
 const scene=new THREE.Scene();
 scene.add(new THREE.HemisphereLight(0xf5f7ff,0x55483a,2.0));
 const key=new THREE.DirectionalLight(0xffffff,3.2);key.position.set(4,7,5);scene.add(key);
 const fill=new THREE.DirectionalLight(0x9bc9f0,1.25);fill.position.set(-5,3,-3);scene.add(fill);
 const rim=new THREE.PointLight(0xffe3b8,1.1,10);rim.position.set(-2,4,4);scene.add(rim);
 const group=new THREE.Group();scene.add(group);
 const profile=makeProfile(type,style);
 lathe(group,profile,style,bodyMat);
 torus(group,.45,.17,.035,accentMat,style.segments);
 torus(group,.32,.34,.022,darkMat,style.segments);
 if(style.profile==="neo"||style.profile==="titanium"){
  torus(group,.25,.55,.045,accentMat,style.segments);
  torus(group,.31,.91,.035,accentMat,style.segments);
 }else if(style.profile==="wood"){
  torus(group,.39,.25,.018,darkMat,style.segments);
  torus(group,.27,.7,.014,accentMat,style.segments);
 }else if(style.profile==="marble"||style.profile==="ivory"){
  torus(group,.35,.29,.012,accentMat,style.segments);
  torus(group,.24,.76,.012,accentMat,style.segments);
 }else if(style.profile==="ocean"){
  for(let i=0;i<3;i++)torus(group,.34-i*.035,.48+i*.13,.018,accentMat,style.segments);
 }else{
  torus(group,.34,.28,.026,accentMat,style.segments);
  torus(group,.25,.78,.02,accentMat,style.segments);
 }
 if(style.profile==="obsidian"){
  for(let i=0;i<5;i++){
   const shard=addMesh(group,new THREE.ConeGeometry(.075,.24,5),accentMat,[(i-2)*.13,.93,0]);
   shard.rotation.z=(i-2)*.12;
  }
 }
 if(style.profile==="royal"){
  const gem=addMesh(group,new THREE.OctahedronGeometry(.105,0),accentMat,[0,.98,0]);gem.rotation.y=.3;
 }
 if(style.profile==="ocean"){
  for(let i=0;i<4;i++){
   const fin=addMesh(group,new THREE.ConeGeometry(.075,.26,8),accentMat,[Math.cos(i*Math.PI/2)*.28,.84,Math.sin(i*Math.PI/2)*.28]);
   fin.rotation.z=-Math.cos(i*Math.PI/2)*.55;fin.rotation.x=Math.sin(i*Math.PI/2)*.55;
  }
 }
 if(style.profile==="titanium"){
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3;
   addMesh(group,new THREE.SphereGeometry(.035,10,8),accentMat,[Math.cos(a)*.43,.18,Math.sin(a)*.43]);
  }
 }
 addTop(group,type,bodyMat,accentMat,style);
 const initialBounds=new THREE.Box3().setFromObject(group);
 const initialSize=initialBounds.getSize(new THREE.Vector3());
 if(!Number.isFinite(initialSize.y)||initialSize.y<0.00001)throw new Error("Ukuran bidak 3D tidak valid");
 const pieceScale=2.4/initialSize.y;
 group.scale.setScalar(pieceScale);
 group.position.y-=initialBounds.min.y*pieceScale;
 group.updateMatrixWorld(true);
 const projectedMetrics=pieceGroup=>{
  pieceGroup.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(pieceGroup),center=box.getCenter(new THREE.Vector3());
  const viewCamera=new THREE.OrthographicCamera(-1,1,1,-1,.1,50);
  viewCamera.position.set(center.x+4.6,center.y+4.9,center.z+7.4);viewCamera.lookAt(center);
  viewCamera.updateMatrixWorld(true);
  const right=new THREE.Vector3().setFromMatrixColumn(viewCamera.matrixWorld,0);
  const up=new THREE.Vector3().setFromMatrixColumn(viewCamera.matrixWorld,1);
  let maxExtent=0;
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
   const offset=new THREE.Vector3(x,y,z).sub(center);
   maxExtent=Math.max(maxExtent,Math.abs(offset.dot(right)),Math.abs(offset.dot(up)));
  }
  return {center,maxExtent,halfExtent:maxExtent*1.12};
 };
 let frame=projectedMetrics(group);
 const frameKey=shape+":"+side;
 if(type!=="R"){
  let rookFrame=rookFrameCache.get(frameKey);
  if(!rookFrame){
   const reference=buildScene("R",shape,side);
   rookFrame=projectedMetrics(reference.group);
   rookFrameCache.set(frameKey,rookFrame);
   reference.group.traverse(object=>{
    if(object.geometry)object.geometry.dispose();
    if(object.material){
     if(Array.isArray(object.material))object.material.forEach(item=>item.dispose());
     else object.material.dispose();
    }
   });
   reference.scene.clear();
  }
  group.scale.multiplyScalar(rookFrame.maxExtent/frame.maxExtent);
  group.updateMatrixWorld(true);
  frame=projectedMetrics(group);
 }
 const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,50);
 camera.position.set(frame.center.x+4.6,frame.center.y+4.9,frame.center.z+7.4);
 camera.lookAt(frame.center);
 const halfExtent=type==="R"?frame.halfExtent:rookFrameCache.get(frameKey).halfExtent;
 camera.left=-halfExtent;camera.right=halfExtent;camera.top=halfExtent;camera.bottom=-halfExtent;
 camera.updateProjectionMatrix();
 return {scene,camera,group};
}
function keyFor(img){return [img.dataset.pieceShape||"classic",(img.dataset.pieceType||"p").toUpperCase(),img.dataset.pieceSide||"white"].join(":");}
function fallback(img){if(img.dataset.fallback)img.src=img.dataset.fallback;img.classList.add("piece-3d-fallback");}
function render(img){
 if(!img||!img.isConnected)return;
 const key=keyFor(img);
 if(cache.has(key)){img.src=cache.get(key);img.classList.add("piece-3d-ready");return;}
 const persisted=readPersistentImage(key);
 if(persisted){cache.set(key,persisted);img.src=persisted;img.classList.add("piece-3d-ready");return;}
 if(!initRenderer()){fallback(img);return;}
 try{
  const [shape,type,side]=key.split(":");
  const model=buildScene(type,shape,side);
  renderer.render(model.scene,model.camera);
  const data=renderer.domElement.toDataURL("image/png");
  cache.set(key,data);savePersistentImage(key,data);img.src=data;img.classList.add("piece-3d-ready");
  model.group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});
  model.scene.clear();
 }catch(e){fallback(img);}
}
function pump(){
 if(working||!queue.length)return;
 working=true;
 const img=queue.shift();render(img);working=false;
 if(queue.length){const raf=window.requestAnimationFrame||function(fn){setTimeout(fn,16);};raf(pump);}
}
function enqueue(img){
 if(!img||queued.has(img))return;queued.add(img);queue.push(img);pump();
}
function mount(img){
 if(!img)return;
 const key=keyFor(img);
 if(cache.has(key)){img.src=cache.get(key);img.classList.add("piece-3d-ready");return;}
 const persisted=readPersistentImage(key);
 if(persisted){cache.set(key,persisted);img.src=persisted;img.classList.add("piece-3d-ready");return;}
 if(!initRenderer()){fallback(img);return;}
 if(!observer&&"IntersectionObserver" in window){
  observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){observer.unobserve(entry.target);enqueue(entry.target);}}),{root:null,rootMargin:"120px",threshold:.01});
 }
 if(observer)observer.observe(img);else enqueue(img);
}
window.ChessPiece3D={mount,clearCache:function(){cache.clear();}};
})();