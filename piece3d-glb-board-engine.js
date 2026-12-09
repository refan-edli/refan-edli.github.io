(function(){
"use strict";
const pending=new Set();
let api=null;
let booting=null;
function boot(){
 if(!booting)booting=import("./piece3d-glb-board-engine-module.js").then(module=>{
  api=module;
  pending.forEach(img=>api.mount(img));
  pending.clear();
  return api;
 }).catch(error=>{
  console.warn("Board GLB piece engine could not start:",error);
  booting=null;
  return null;
 });
 return booting;
}
function mount(img){
 if(api){api.mount(img);return;}
 pending.add(img);
 boot();
}
window.ChessPieceGLBBoard={mount,clearCache:function(){if(api)api.clearCache();}};
})();