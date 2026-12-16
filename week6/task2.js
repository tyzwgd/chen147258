const embeddedTextures={
  "rock_boulder_dry_Diffuse.jpg": "./assets/week06/rock_boulder_dry_Diffuse.jpg",
  "rock_boulder_dry_nor_gl.jpg": "./assets/week06/rock_boulder_dry_nor_gl.jpg",
  "rock_boulder_dry_arm.png": "./assets/week06/rock_boulder_dry_arm.png",
  "studio_small_09_tonemapped.jpg": "./assets/week06/studio_small_09_tonemapped.jpg"
};
/* AI-assisted reference, Week 6 Task 2. Verify masks and revise personally before submission. */
(()=>{'use strict';
const cv=document.querySelector('#cv'),gl=D.context(cv);if(!gl)return;
const VS=`#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
uniform mat4 uVP,uModel;
out vec3 vP,vN,vLocal; out vec2 vUV;
void main(){vec4 world=uModel*vec4(aPos,1.);vP=world.xyz;vN=mat3(transpose(inverse(uModel)))*aNormal;vLocal=aPos;vUV=aUV;gl_Position=uVP*world;}`;
const FS=`#version 300 es
precision highp float;
const float PI=3.14159265;
in vec3 vP,vN,vLocal; in vec2 vUV; out vec4 outColor;
uniform sampler2D uColor,uNormal,uARM,uEnv;
uniform vec3 uEye,uSun,uTint;
uniform float uHeat,uAsh;
uniform int uMode,uIsSun;
uniform float uRough,uMetal,uNormalStrength,uPower,uAmbient,uEnvPower;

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


float hash3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Rule 1: proximity to the star expands molten fissures, predominantly near the equator.
float heatMask(vec3 p,float heat){
 if(heat<=0.0)return 0.0;
 float n=noise3(p*7.0)*0.65+noise3(p*18.0)*0.35;
 float fissure=1.0-abs(n-0.50)*2.0;
 float field=0.65*fissure+0.35*(1.0-abs(p.y));
 return smoothstep(1.06-heat*0.70,1.14-heat*0.70,field);
}
// Rule 2: eruption activity deposits ash in independent irregular local patches.
float ashMask(vec3 p,float ash){
 if(ash<=0.0)return 0.0;
 float field=noise3(p*5.0+vec3(17,6,12))*0.75+noise3(p*13.0)*0.25;
 return smoothstep(1.02-ash*0.73,1.13-ash*0.73,field);
}
void main(){
 vec3 local=normalize(vLocal);
 if(uIsSun==1){float n=noise3(local*17.0);float f=0.65+0.35*pow(max(dot(normalize(vN),normalize(uEye-vP)),0.0),0.4);outColor=vec4(mix(vec3(1.,.30,.035),vec3(1.,.93,.52),n)*f,1.);return;}
 float heat=heatMask(local,uHeat),ash=ashMask(local,uAsh);
 if(uMode==2||uMode==3){outColor=vec4(vec3(uMode==2?heat:ash),1.0);return;}
 if(uMode==1){heat=0.0;ash=0.0;}

 vec3 N=normalize(vN),V=normalize(uEye-vP),L=normalize(uSun-vP);
 // 1. Base color: sRGB texture -> linear lighting space.
 vec3 base=srgbToLinear(texture(uColor,vUV).rgb)*uTint;
 // 3. ARM: linear data channels (AO, roughness, metallic).
 vec3 arm=texture(uARM,vUV).rgb;
 float ao=arm.r;
 float rough=clamp(arm.g*uRough,0.045,1.0),metal=clamp(arm.b*uMetal,0.0,1.0);
 // 4. Reconstruct tangent space from position and UV derivatives.
 // Mask values change both color and roughness; ash covers the molten region when they overlap.
 base=mix(base,srgbToLinear(vec3(1.0,.26,.035)),heat);
 rough=mix(rough,.24,heat); metal=mix(metal,.0,heat);
 base=mix(base,srgbToLinear(vec3(.60,.66,.71)),ash);
 rough=mix(rough,.94,ash); metal=mix(metal,.0,ash);
 vec3 dpdx=dFdx(vP),dpdy=dFdy(vP);
 vec2 duvdx=dFdx(vUV),duvdy=dFdy(vUV);
 float det=duvdx.x*duvdy.y-duvdx.y*duvdy.x;
 if(abs(det)>1e-10 && uNormalStrength>0.0){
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

 color+=heat*(1.0-ash)*vec3(1.6,.19,.015);
 color=max(color,vec3(0.0));
 color=color/(1.0+color); // HDR → 표시 범위
 outColor=vec4(linearToSrgb(color),1.0);
}`;
const prog=D.program(gl,VS,FS),U=D.uniforms(gl,prog,['uVP','uModel','uEye','uSun','uTint','uRough','uMetal','uNormalStrength','uPower','uAmbient','uEnvPower','uColor','uNormal','uARM','uEnv','uHeat','uAsh','uMode','uIsSun']);
const mesh=D.upload(gl,D.revolution(D.profiles.sphere(1,64),96));
const names=['rock_boulder_dry_Diffuse.jpg','rock_boulder_dry_nor_gl.jpg','rock_boulder_dry_arm.png','studio_small_09_tonemapped.jpg'];
const textures=[];let ready=false;
async function load(name,index){const img=new Image();img.src=(typeof embeddedTextures!=='undefined')?embeddedTextures[name]:'assets/week06/'+name;await img.decode();const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);if(index===3)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);textures[index]=t;}
Promise.all(names.map(load)).then(()=>{ready=true;document.querySelector('#status').textContent='텍스처 로딩 완료 · PBR 적용';}).catch(e=>{document.querySelector('#status').textContent='텍스처 오류: '+e.message;});
const S=D.UI('#ui',[
{id:'heat',label:'조건 1 · 태양 접근도 (%)',min:0,max:100,step:1,value:50},
{id:'ash',label:'조건 2 · 화산 활동 (%)',min:0,max:100,step:1,value:35},
{id:'mode',type:'select',label:'계산 결과 보기',value:'0',options:[{value:'0',label:'변화 표면 (Changed)'},{value:'1',label:'기본 표면 (Base)'},{value:'2',label:'마스크 1 · 용암 (흑백)'},{value:'3',label:'마스크 2 · 화산재 (흑백)'}]},
{id:'spin',type:'check',label:'행성 자전 (Auto rotation)',value:true},
{id:'normal',label:'normal 강도',min:0,max:5,step:.1,value:1.5},
{id:'power',label:'태양빛 세기',min:0,max:8,step:.1,value:5},
{id:'resetSpin',type:'button',label:'자전 각도 초기화',onClick:()=>{angle=0;}},
]);
const cam=D.orbit(cv,{dist:10.8,pitch:.12,yaw:.12,min:5,max:25});
let angle=0;document.querySelector('#reset').onclick=()=>{cam.dist=10.8;cam.yaw=.12;cam.pitch=.12;angle=0;};
const view=D.M4.create(),proj=D.M4.create(),vp=D.M4.create(),model=D.M4.create();
const sun=[-2.8,0,0.35];
function draw(pos,scale,spin,isSun){model.set([Math.cos(spin)*scale,0,-Math.sin(spin)*scale,0,0,scale,0,0,Math.sin(spin)*scale,0,Math.cos(spin)*scale,0,...pos,1]);gl.uniformMatrix4fv(U.uModel,false,model);gl.uniform1i(U.uIsSun,isSun?1:0);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);}
D.loop((t,dt)=>{if(!ready)return;D.fit(cv);gl.viewport(0,0,cv.width,cv.height);gl.clearColor(.024,.035,.07,1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(S.spin)angle=(angle+Math.min(dt,.05)*.26)%(2*Math.PI);
const heat=S.heat/100,ash=S.ash/100;const distance=6.5-3.6*heat;const pos=[sun[0]+distance,0,0];const eye=cam.eye([0,0,0]);D.M4.lookAt(view,eye,[0,0,0],[0,1,0]);D.M4.perspective(proj,Math.PI/4,cv.width/cv.height,.1,100);D.M4.multiply(vp,proj,view);
gl.useProgram(prog);gl.uniformMatrix4fv(U.uVP,false,vp);gl.uniform3fv(U.uEye,eye);gl.uniform3fv(U.uSun,sun);gl.uniform3fv(U.uTint,[.88,.85,.81]);gl.uniform1i(U.uMode,Number(S.mode));
for(const [k,v] of Object.entries({uHeat:heat,uAsh:ash,uRough:1,uMetal:0,uNormalStrength:S.normal,uPower:S.power*23/(distance*distance),uAmbient:.17,uEnvPower:.28}))gl.uniform1f(U[k],v);
textures.forEach((tex,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(U[['uColor','uNormal','uARM','uEnv'][i]],i);});
gl.bindVertexArray(mesh.vao);draw(sun,.85,0,true);draw(pos,1.10,angle,false);gl.bindVertexArray(null);
document.querySelector('#distance').textContent=distance.toFixed(2)+' AU (교육용 상대 거리)';
});
})();