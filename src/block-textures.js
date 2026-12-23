import {skinNames,skinPixels} from './block-skins.js';

// Both repeatable terrain maps and the instanced detail atlas use these pixels.
function paintSkin(ctx,tile,x,y){
 const pixels=skinPixels(skinNames[tile]);
 for(let i=0;i<256;i++){
  const v=pixels[i];ctx.fillStyle='rgb('+v+','+v+','+v+')';
  ctx.fillRect(x+i%16,y+(i>>4),1,1);
 }
}

// One lazy 16x16 map per skin, shared by all tints for this renderer's lifetime.
export function createSkinTextures(THREE,document){
 const maps=[];
 const textureFor=tile=>{
  if(maps[tile])return maps[tile];
  const canvas=document.createElement('canvas');canvas.width=canvas.height=16;
  paintSkin(canvas.getContext('2d'),tile,0,0);
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.magFilter=THREE.NearestFilter;
  return maps[tile]=texture;
 };
 textureFor.owns=texture=>maps.includes(texture);
 return textureFor;
}

export function createBlockAtlas(THREE,document){
 const cv=document.createElement('canvas');cv.width=cv.height=64;
 const ctx=cv.getContext('2d');
 for(let i=0;i<skinNames.length;i++)paintSkin(ctx,i,i%4*16,(i>>2)*16);
 const map=new THREE.CanvasTexture(cv);
 map.generateMipmaps=false;map.minFilter=map.magFilter=THREE.NearestFilter;
 const material=new THREE.MeshLambertMaterial({map});
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec2 skinCell;\n'+shader.vertexShader.replace('#include <uv_vertex>',
   '#include <uv_vertex>\n vUv = (skinCell + clamp(vUv, 0.001, 0.999)) * 0.25;');
 };
 return material;
}
