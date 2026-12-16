const embeddedTextures={
  "rusty_metal_04_nor_gl.jpg": "./assets/week06/rusty_metal_04_nor_gl.jpg",
  "wood_planks_Diffuse.jpg": "./assets/week06/wood_planks_Diffuse.jpg",
  "rock_boulder_dry_nor_gl.jpg": "./assets/week06/rock_boulder_dry_nor_gl.jpg",
  "wood_planks_nor_gl.jpg": "./assets/week06/wood_planks_nor_gl.jpg",
  "studio_small_09_tonemapped.jpg": "./assets/week06/studio_small_09_tonemapped.jpg",
  "wood_planks_arm.png": "./assets/week06/wood_planks_arm.png",
  "rock_boulder_dry_arm.png": "./assets/week06/rock_boulder_dry_arm.png",
  "rusty_metal_04_arm.png": "./assets/week06/rusty_metal_04_arm.png",
  "rock_boulder_dry_Diffuse.jpg": "./assets/week06/rock_boulder_dry_Diffuse.jpg",
  "rusty_metal_04_Diffuse.jpg": "./assets/week06/rusty_metal_04_Diffuse.jpg"
};
/* 6주차 실습 1 시작 코드. TODO 1~5를 직접 작성하여 완성하세요.
 * 비교 예제 d06-materials.js는 정답을 확인하는 참고 자료입니다.
 * Copilot에 각 TODO와 week06.md 수식을 읽히고 코드를 제안받아도 됩니다.
 * 각 단계에서 무엇이 왜 달라졌는지 직접 화면으로 검증하세요.
 */
(() => {
'use strict';
const cv=document.querySelector('#cv'), gl=D.context(cv); if(!gl)return;
const VS=`#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
uniform mat4 uVP;
out vec3 vP,vN; out vec2 vUV;
void main(){vP=aPos;vN=aNormal;vUV=aUV;gl_Position=uVP*vec4(aPos,1.);}`;
const FS=`#version 300 es
precision highp float;
const float PI=3.14159265;
in vec3 vP,vN; in vec2 vUV; out vec4 outColor;
uniform sampler2D uColor,uNormal,uARM,uEnv;
uniform vec3 uEye,uLight,uTint;
uniform float uRough,uMetal,uNormalStrength,uPower,uAmbient,uEnvPower;
uniform bool uUseColor,uUseARM,uUseNormal;

vec3 srgbToLinear(vec3 c){
 return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));
}
vec3 linearToSrgb(vec3 c){
 return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
}

// TODO 2: D(GGX), F(Schlick), G(Smith-Schlick)를 계산해
// 직접광 PBR 결과를 반환하세요. 6주차 3-2절을 참고하세요.
vec3 directPBR(vec3 N,vec3 V,vec3 L,vec3 base,float rough,float metal){
 vec3 H=normalize(V+L);
 float nl=max(dot(N,L),0.0), nv=max(dot(N,V),0.0);
 float nh=max(dot(N,H),0.0), vh=max(dot(V,H),0.0);
 if(nl<=0.0||nv<=0.0)return vec3(0.0);
 float a=rough*rough, a2=a*a;
 float d=nh*nh*(a2-1.0)+1.0;
 float D=a2/max(PI*d*d,1e-9);
 vec3 F0=mix(vec3(0.04),base,metal);
 vec3 F=F0+(1.0-F0)*pow(1.0-vh,5.0);
 float k=(rough+1.0)*(rough+1.0)/8.0;
 float G=(nv/(nv*(1.0-k)+k))*(nl/(nl*(1.0-k)+k));
 vec3 spec=D*F*G/max(4.0*nv*nl,1e-5);
 vec3 diffuse=(1.0-F)*(1.0-metal)*base/PI;
 return (diffuse+spec)*nl;
}

void main(){
 vec3 N=normalize(vN),V=normalize(uEye-vP),L=normalize(uLight);
 // 1. Base color: sRGB texture -> linear lighting space.
 vec3 base=(uUseColor?srgbToLinear(texture(uColor,vUV).rgb):vec3(0.5))*uTint;
 // 3. ARM: linear data channels (AO, roughness, metallic).
 vec3 arm=uUseARM?texture(uARM,vUV).rgb:vec3(1.0);
 float ao=arm.r;
 float rough=clamp(arm.g*uRough,0.045,1.0),metal=clamp(arm.b*uMetal,0.0,1.0);
 // 4. Reconstruct tangent space from position and UV derivatives.
 vec3 dpdx=dFdx(vP),dpdy=dFdy(vP);
 vec2 duvdx=dFdx(vUV),duvdy=dFdy(vUV);
 float det=duvdx.x*duvdy.y-duvdx.y*duvdy.x;
 if(uUseNormal && abs(det)>1e-10 && uNormalStrength>0.0){
  vec3 T=(dpdx*duvdy.y-dpdy*duvdx.y)/det;
  vec3 B=(-dpdx*duvdy.x+dpdy*duvdx.x)/det;
  T=normalize(T-N*dot(N,T));
  B=normalize(cross(N,T))*sign(dot(cross(N,T),B));
  vec3 mapN=texture(uNormal,vUV).rgb*2.0-1.0;
  mapN=normalize(vec3(mapN.xy*uNormalStrength,max(mapN.z,0.001)));
  N=normalize(mat3(T,B,N)*mapN);
 }
 // 2. Direct GGX lighting plus constant indirect light; AO only on indirect.
 vec3 F0=mix(vec3(0.04),base,metal);
 float nv=max(dot(N,V),0.0);
 vec3 F=F0+(1.0-F0)*pow(1.0-nv,5.0);
 vec3 color=uPower*directPBR(N,V,L,base,rough,metal);
 color+=uAmbient*((1.0-F)*(1.0-metal)*base+F)*ao;
 // 5. Approximate environment reflection with roughness-dependent LOD.
 vec3 R=reflect(-V,N);
 vec2 envUV=vec2(atan(R.z,R.x)/(2.0*PI)+0.5,asin(clamp(R.y,-1.0,1.0))/PI+0.5);
 float maxLod=floor(log2(float(max(textureSize(uEnv,0).x,textureSize(uEnv,0).y))));
 vec3 env=srgbToLinear(textureLod(uEnv,envUV,rough*maxLod).rgb);
 color+=uEnvPower*env*F*ao;

 color=max(color,vec3(0.0));
 color=color/(1.0+color); // HDR → 표시 범위
 outColor=vec4(linearToSrgb(color),1.0);
}`;
const prog=D.program(gl,VS,FS),U=D.uniforms(gl,prog,[
 'uVP','uEye','uLight','uTint','uRough','uMetal','uNormalStrength','uPower','uAmbient','uEnvPower',
 'uColor','uNormal','uARM','uEnv','uUseColor','uUseARM','uUseNormal'
]);
const mesh=D.upload(gl,D.cube(1.9));
const assets={wood_planks:['Diffuse','nor_gl','arm'],rusty_metal_04:['Diffuse','nor_gl','arm'],rock_boulder_dry:['Diffuse','nor_gl','arm']};
const textures={},jobs=[];let failed=false;
function load(name){
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,255,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 jobs.push(new Promise(resolve=>{const img=new Image();img.onload=()=>{
  gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  resolve();
 };img.onerror=()=>{failed=true;resolve();};
 img.src=embeddedTextures[name+(name.endsWith('_arm')?'.png':'.jpg')];}));
 return tex;
}
for(const [asset,kinds] of Object.entries(assets))textures[asset]=kinds.map(kind=>load(asset+'_'+kind));
const envTex=load('studio_small_09_tonemapped');
gl.bindTexture(gl.TEXTURE_2D,envTex);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
Promise.all(jobs).then(()=>{document.querySelector('#status').textContent=failed?'텍스처 로딩 실패: HTTP 서버와 파일 경로 확인':'텍스처 로딩 완료 · PBR 재질 적용';});
document.querySelector('#ui').innerHTML='';
const S=D.UI('#ui',[
 {id:'material',type:'select',label:'재질 선택',value:'rusty_metal_04',options:[
  {value:'rusty_metal_04',label:'녹슨 금속'},{value:'wood_planks',label:'나무'},{value:'rock_boulder_dry',label:'돌'}]},
 {id:'useColor',type:'check',label:'Color Map (색상 맵)',value:true},
 {id:'useARM',type:'check',label:'ARM Map (ARM 맵)',value:true},
 {id:'useNormal',type:'check',label:'Normal Map (노멀 맵)',value:true},
 {id:'filter',type:'select',label:'Texture Filtering (텍스처 필터링)',value:'mipmap',options:[{value:'nearest',label:'Nearest (최근접)'},{value:'linear',label:'Linear (선형)'},{value:'mipmap',label:'Trilinear Mipmap (삼선형 밉맵)'}]},
 {id:'rough',label:'roughness 배율',min:.05,max:1,step:.01,value:1},
 {id:'metal',label:'metallic 배율',min:0,max:1,step:.01,value:1},
 {id:'normal',label:'normal 강도',min:0,max:10,step:.1,value:5},
 {id:'power',label:'직접광 세기',min:0,max:8,step:.1,value:4},
 {id:'ambient',label:'상수 ambient',min:0,max:1,step:.01,value:.15},
 {id:'env',label:'환경맵 반사 세기',min:0,max:3,step:.1,value:1.5},
]);

const cam=D.orbit(cv,{dist:3.7,pitch:.15});document.querySelector('#reset').onclick=()=>{cam.dist=3.7;cam.yaw=0;cam.pitch=.15;};
const view=D.M4.create(),proj=D.M4.create(),vp=D.M4.create();
document.querySelector('#note').textContent='PBR: base color, GGX, ARM, normal map, environment reflection. Color/ARM/Normal 체크박스와 Texture Filtering으로 비교하세요. ARM을 끄면 AO=1, roughness/metallic은 슬라이더 값만 사용합니다.';
const sampler=gl.createSampler();
let lastFilter=null;
let visible=true;new IntersectionObserver(e=>visible=e[0].isIntersecting).observe(cv);
D.loop(()=>{
 if(!visible||document.hidden)return;
 D.fit(cv);gl.viewport(0,0,cv.width,cv.height);D.clearColor(gl);gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const eye=cam.eye([0,0,0]);D.M4.lookAt(view,eye,[0,0,0],[0,1,0]);D.M4.perspective(proj,Math.PI/4,cv.width/cv.height,.1,100);D.M4.multiply(vp,proj,view);
 gl.useProgram(prog);gl.uniformMatrix4fv(U.uVP,false,vp);gl.uniform3fv(U.uEye,eye);
 gl.uniform3fv(U.uLight,[.6,.7,1.]);gl.uniform3fv(U.uTint,[1.,1.,1.]);
 for(const [key,value] of Object.entries({uRough:S.rough,uMetal:S.metal,uNormalStrength:S.normal,uPower:S.power,uAmbient:S.ambient,uEnvPower:S.env}))gl.uniform1f(U[key],value);
 for(const [key,value] of Object.entries({uUseColor:S.useColor,uUseARM:S.useARM,uUseNormal:S.useNormal}))gl.uniform1i(U[key],value?1:0);
 if(lastFilter!==S.filter){
  const nearest=S.filter==='nearest';
  gl.samplerParameteri(sampler,gl.TEXTURE_MAG_FILTER,nearest?gl.NEAREST:gl.LINEAR);
  gl.samplerParameteri(sampler,gl.TEXTURE_MIN_FILTER,nearest?gl.NEAREST:S.filter==='linear'?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR);
  lastFilter=S.filter;
 }
 [...textures[S.material],envTex].forEach((tex,i)=>{
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);gl.bindSampler(i,i<3?sampler:null);
  gl.uniform1i(U[['uColor','uNormal','uARM','uEnv'][i]],i);
 });
 gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);gl.bindVertexArray(null);
});
})();
