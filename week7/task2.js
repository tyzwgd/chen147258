/* 202421936 유락진 · 7주차 실습 2 */
(() => {
  'use strict';
  // Keep benchmark frames off screen. Only publish a completed preview.
  const preview=document.querySelector('#cv'), screen2d=preview.getContext('2d');
  const cv=document.createElement('canvas'),gl=D.context(cv);
  if(!gl)return;
  const camera=[0,0.05,4.5],target=[0,0,-1],light=[0,1.78,-1.7];
  const S=D.UI('#ui',[
    {id:'mode',type:'select',label:'화면',value:'0',options:[
      {value:'0',label:'① Local: 삼각형 + 직접광'},
      {value:'1',label:'② Ray tracing: 그림자 광선'},
      {value:'2',label:'③ Path tracing: 확산 반사'}]},
    {id:'resolution',type:'select',label:'측정 해상도',value:'320',options:[
      {value:'320',label:'320 × 180'}, {value:'640',label:'640 × 360'},
      {value:'960',label:'960 × 540'}, {value:'1280',label:'1280 × 720'},
      {value:'1920',label:'1920 × 1080 (고부하)'}]},
    {id:'samples',type:'select',label:'Path 표본/픽셀',value:'8',options:[
      {value:'4',label:'4개'}, {value:'8',label:'8개'}, {value:'16',label:'16개'},
      {value:'32',label:'32개 (고부하)'}]},
    {id:'bounces',type:'select',label:'Path 최대 반사',value:'2',options:[
      {value:'1',label:'1회'}, {value:'2',label:'2회'}, {value:'3',label:'3회'}, {value:'4',label:'4회'}]},
    {id:'advanced',type:'check',label:'거울·굴절·환경 반사',value:true}
  ]);
  const keyName='week7.v1';
  const limits={resolution:['320','640','960','1280','1920'],samples:['4','8','16','32'],bounces:['1','2','3','4']};
  function chooseInitialProfile(){
    try{
      const p=JSON.parse(localStorage.getItem(keyName));
      if(p && typeof p.advanced==='boolean' && Object.keys(limits).every(k=>limits[k].includes(p[k])))
        return {...p,name:'이 기기의 실측 설정'};
    }catch{}
    return {name:'측정 전 공통 조건',resolution:'640',samples:'8',bounces:'2',advanced:true};
  }
  function apply(p){
    for(const id of ['mode',...Object.keys(limits)]){
      S[id]=p[id]??'2';
      document.querySelector('#ui .ctl[data-id="'+id+'"] select').value=S[id];
    }
    S.advanced=p.advanced;
    document.querySelector('#ui .ctl[data-id="advanced"] input').checked=S.advanced;
  }
  const initialProfile=chooseInitialProfile();
  apply(initialProfile);
  document.querySelector('#profile').textContent=`자동 시작 설정: ${initialProfile.name} · ${S.resolution}×${Number(S.resolution)*9/16} · ${S.samples}표본 · ${S.bounces}회 반사 · 고급 효과 ${S.advanced?'켬':'끔'}`;
  const rasterVS=`#version 300 es
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec3 aNormal;
  layout(location=2) in vec3 aColor;
  uniform mat4 uVP;
  out vec3 vPos,vNormal,vColor;
  void main(){vPos=aPos;vNormal=aNormal;vColor=aColor;gl_Position=uVP*vec4(aPos,1.0);}`;
  const rasterFS=`#version 300 es
  precision highp float;
  in vec3 vPos,vNormal,vColor;
  out vec4 outColor;
  vec3 tone(vec3 c){return pow(c/(1.0+c),vec3(1.0/2.2));}
  void main(){
    if(vColor.r>2.0){outColor=vec4(tone(vColor),1.0);return;}
    vec3 d=vec3(0.0,1.78,-1.7)-vPos;
    float n=max(dot(normalize(vNormal),normalize(d)),0.0);
    vec3 c=vColor*(0.025+16.0*n/(1.0+0.25*dot(d,d)));
    outColor=vec4(tone(c),1.0);
  }`;
  const rayVS=`#version 300 es
  layout(location=0) in vec2 aPos;
  void main(){gl_Position=vec4(aPos,0.0,1.0);}`;
  const rayFS=`#version 300 es
  precision highp float;
  uniform vec2 uRes;
  uniform int uMode,uSamples,uBounces,uAdvanced;
  out vec4 outColor;
  const float PI=3.14159265359;
  struct Hit{float t;vec3 p,n,color;int id;};
  void trace(vec3 ro,vec3 rd,out Hit h){
    h.t=1e20;h.id=-1;h.p=vec3(0);h.n=vec3(0);h.color=vec3(0);
    for(int i=0;i<3;i++){
      vec3 c=i==0?vec3(-0.65,-0.70,-1.75):i==1?vec3(0.84,-0.97,-2.25):vec3(0.05,-0.99,-0.53);
      float r=i==0?0.70:i==1?0.43:0.40;
      vec3 oc=ro-c;float b=dot(oc,rd),d=b*b-dot(oc,oc)+r*r;
      if(d<0.0)continue;
      float t=-b-sqrt(d);if(t<0.003)t=-b+sqrt(d);
      if(t>0.003&&t<h.t){h.t=t;h.p=ro+t*rd;h.n=normalize(h.p-c);h.color=i==0?vec3(0.76,0.78,0.72):i==1?vec3(0.27,0.52,0.86):vec3(0.75,0.90,0.98);h.id=i;}
    }
    for(int i=0;i<5;i++){
      vec3 n;float plane,denom,orig;
      if(i==0){n=vec3(0,1,0);plane=-1.4;denom=rd.y;orig=ro.y;}
      else if(i==1){n=vec3(1,0,0);plane=-2.0;denom=rd.x;orig=ro.x;}
      else if(i==2){n=vec3(-1,0,0);plane=2.0;denom=rd.x;orig=ro.x;}
      else if(i==3){n=vec3(0,-1,0);plane=2.0;denom=rd.y;orig=ro.y;}
      else{n=vec3(0,0,1);plane=-3.5;denom=rd.z;orig=ro.z;}
      if(abs(denom)<0.00001)continue;
      float t=(plane-orig)/denom;if(t<0.003||t>=h.t)continue;
      vec3 p=ro+t*rd;
      if(abs(p.x)>2.001||p.y< -1.401||p.y>2.001||p.z< -3.501||p.z>1.501)continue;
      h.t=t;h.p=p;h.n=n;h.id=i+3;
      h.color=i==1?vec3(0.88,0.15,0.10):i==2?vec3(0.12,0.68,0.30):vec3(0.76,0.75,0.69);
    }
  }
  bool lamp(Hit h){return h.id==6&&abs(h.p.x)<0.45&&abs(h.p.z+1.7)<0.35;}
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  vec2 rand2(vec2 seed){return vec2(hash(seed),hash(seed+vec2(19.17,47.31)));}
  vec3 direct(Hit h,vec3 lightPos){
    vec3 d=lightPos-h.p;float dist=length(d);vec3 L=d/dist;
    float n=max(dot(h.n,L),0.0);if(n<=0.0)return vec3(0);
    Hit block;trace(h.p+h.n*0.008,L,block);
    if(block.id>=0&&block.t<dist-0.02)return vec3(0);
    return h.color*(16.0*n/(1.0+0.25*dist*dist));
  }
  // 분석용 환경 조명: 보이지 않는 밝은 창·천장 줄무늬가 반사 방향에 나타난다.
  vec3 sky(vec3 rd){
    vec3 base=mix(vec3(0.015,0.025,0.05),vec3(0.24,0.38,0.56),smoothstep(-0.3,0.8,rd.y));
    float window=smoothstep(0.94,0.99,dot(rd,normalize(vec3(-0.7,0.5,0.5))));
    float strip=smoothstep(0.985,0.999,abs(rd.x))*smoothstep(0.1,0.6,rd.y);
    return base+vec3(2.4,2.1,1.7)*window+vec3(0.6,0.8,1.2)*strip;
  }
  vec3 rayColor(vec3 ro,vec3 rd){
    vec3 radiance=vec3(0),weight=vec3(1);
    for(int bounce=0;bounce<4;bounce++){
      Hit h;trace(ro,rd,h);
      if(h.id<0){radiance+=weight*sky(rd);break;}
      if(lamp(h)){radiance+=weight*vec3(5.0,4.5,3.6);break;}
      if(uAdvanced==1&&h.id==0&&bounce<3){
        radiance+=weight*direct(h,vec3(0,1.78,-1.7))*0.10;
        weight*=vec3(0.88,0.91,0.93);
        rd=reflect(rd,h.n);ro=h.p+h.n*0.008;continue;
      }
      if(uAdvanced==1&&h.id==2&&bounce<3){
        bool entering=dot(rd,h.n)<0.0;
        vec3 N=entering?h.n:-h.n;
        radiance+=weight*(vec3(0.025,0.035,0.045)+sky(reflect(rd,N))*0.06);
        vec3 next=refract(rd,N,entering?1.0/1.45:1.45);
        if(length(next)<0.01)next=reflect(rd,N);
        rd=normalize(next);ro=h.p+rd*0.008;
        weight*=vec3(0.96,0.98,1.0);continue;
      }
      radiance+=weight*(h.color*0.025+direct(h,vec3(0,1.78,-1.7)));
      break;
    }
    return radiance;
  }
  vec3 path(vec3 ro,vec3 rd,int sampleIndex){
    vec3 radiance=vec3(0),weight=vec3(1);
    for(int bounce=0;bounce<5;bounce++){
      Hit h;trace(ro,rd,h);
      if(h.id<0){radiance+=weight*sky(rd);break;}
      if(lamp(h)){radiance+=weight*vec3(5.0,4.5,3.6);break;}
      vec2 seed=gl_FragCoord.xy+vec2(float(sampleIndex)*73.3,float(bounce)*137.9);
      vec2 lightRand=rand2(seed+vec2(3.1,8.4));
      vec3 lightPos=vec3((lightRand.x-0.5)*0.9,1.78,-1.7+(lightRand.y-0.5)*0.7);
      if(uAdvanced==0||h.id!=2)radiance+=weight*direct(h,lightPos)*(uAdvanced==1&&h.id==0?0.10:1.0);
      if(bounce>=uBounces){
        if(uAdvanced==1&&h.id==2)radiance+=weight*(vec3(0.025,0.035,0.045)+sky(reflect(rd,h.n))*0.12);
        break;
      }
      if(uAdvanced==1&&h.id==0){
        rd=reflect(rd,h.n);ro=h.p+h.n*0.008;weight*=vec3(0.88,0.91,0.93);continue;
      }
      if(uAdvanced==1&&h.id==2){
        bool entering=dot(rd,h.n)<0.0;
        vec3 N=entering?h.n:-h.n;
        radiance+=weight*(vec3(0.025,0.035,0.045)+sky(reflect(rd,N))*0.06);
        vec3 next=refract(rd,N,entering?1.0/1.45:1.45);
        if(length(next)<0.01)next=reflect(rd,N);
        rd=normalize(next);ro=h.p+rd*0.008;weight*=vec3(0.96,0.98,1.0);continue;
      }
      vec2 r=rand2(seed);float a=2.0*PI*r.x,rad=sqrt(r.y);
      vec3 T=normalize(cross(abs(h.n.y)<0.9?vec3(0,1,0):vec3(1,0,0),h.n));
      vec3 B=cross(h.n,T);
      rd=normalize(T*(rad*cos(a))+B*(rad*sin(a))+h.n*sqrt(1.0-r.y));
      ro=h.p+h.n*0.008;
      weight*=h.color;
    }
    return radiance;
  }
  vec3 tone(vec3 c){return pow(max(c/(1.0+c),vec3(0)),vec3(1.0/2.2));}
  void main(){
    vec2 uv=(2.0*gl_FragCoord.xy-uRes)/uRes.y;
    vec3 eye=vec3(0,0.05,4.5),target=vec3(0,0,-1);
    vec3 fwd=normalize(target-eye),right=normalize(cross(fwd,vec3(0,1,0))),up=cross(right,fwd);
    vec3 rd=normalize(1.7*fwd+uv.x*right+uv.y*up);
    vec3 col;
    if(uMode==1){
      col=rayColor(eye,rd);
    }else{
      col=vec3(0);
      for(int s=0;s<32;s++){
        if(s>=uSamples)break;
        col+=path(eye,rd,s);
      }
      col/=float(uSamples);
    }
    outColor=vec4(tone(col),1.0);
  }`;
  const rasterProgram=D.program(gl,rasterVS,rasterFS),rayProgram=D.program(gl,rayVS,rayFS);
  const rayU=D.uniforms(gl,rayProgram,['uRes','uMode','uSamples','uBounces','uAdvanced']);
  const rasterVP=gl.getUniformLocation(rasterProgram,'uVP');
  const verts=[];
  function vertex(p,n,c){verts.push(...p,...n,...c);}
  function quad(a,b,c,d,n,color){for(const p of [a,b,c,a,c,d])vertex(p,n,color);}
  const cream=[0.76,0.75,0.69],red=[0.88,0.15,0.10],green=[0.12,0.68,0.30];
  quad([-2,-1.4,1.5],[2,-1.4,1.5],[2,-1.4,-3.5],[-2,-1.4,-3.5],[0,1,0],cream);
  quad([-2,-1.4,-3.5],[-2,-1.4,1.5],[-2,2,1.5],[-2,2,-3.5],[1,0,0],red);
  quad([2,-1.4,1.5],[2,-1.4,-3.5],[2,2,-3.5],[2,2,1.5],[-1,0,0],green);
  quad([-2,2,-3.5],[2,2,-3.5],[2,2,1.5],[-2,2,1.5],[0,-1,0],cream);
  quad([-2,-1.4,-3.5],[2,-1.4,-3.5],[2,2,-3.5],[-2,2,-3.5],[0,0,1],cream);
  quad([-0.45,1.991,-2.05],[0.45,1.991,-2.05],[0.45,1.991,-1.35],[-0.45,1.991,-1.35],[0,-1,0],[5,4.5,3.6]);
  function sphere(center,r,color){
    const rings=22,steps=32;
    function point(i,j){const phi=Math.PI*i/rings,theta=2*Math.PI*j/steps;return [Math.sin(phi)*Math.cos(theta),Math.cos(phi),Math.sin(phi)*Math.sin(theta)];}
    for(let i=0;i<rings;i++)for(let j=0;j<steps;j++){
      const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
      for(const n of [a,b,c,a,c,d])vertex(center.map((v,k)=>v+r*n[k]),n,color);
    }
  }
  sphere([-0.65,-0.70,-1.75],0.70,[0.76,0.78,0.72]);
  sphere([0.84,-0.97,-2.25],0.43,[0.27,0.52,0.86]);
  sphere([0.05,-0.99,-0.53],0.40,[0.75,0.90,0.98]);
  const meshCount=verts.length/9;
  const meshVao=gl.createVertexArray();gl.bindVertexArray(meshVao);
  const meshBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,meshBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
  for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12);}
  const quadVao=gl.createVertexArray();gl.bindVertexArray(quadVao);
  const quadBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quadBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindVertexArray(null);
  const projection=D.M4.perspective(D.M4.create(),2*Math.atan(1/1.7),16/9,0.1,50);
  const view=D.M4.lookAt(D.M4.create(),camera,target,[0,1,0]);
  const vp=D.M4.multiply(D.M4.create(),projection,view);
  function draw(mode,publish=false){
    const w=Number(S.resolution);if(cv.width!==w){cv.width=w;cv.height=w*9/16;}
    gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0.018,0.025,0.045,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    if(mode===0){
      gl.enable(gl.DEPTH_TEST);gl.useProgram(rasterProgram);gl.uniformMatrix4fv(rasterVP,false,vp);
      gl.bindVertexArray(meshVao);gl.drawArrays(gl.TRIANGLES,0,meshCount);
    }else{
      gl.disable(gl.DEPTH_TEST);gl.useProgram(rayProgram);
      gl.uniform2f(rayU.uRes,cv.width,cv.height);
      gl.uniform1i(rayU.uMode,mode);
      gl.uniform1i(rayU.uSamples,Number(S.samples));
      gl.uniform1i(rayU.uBounces,Number(S.bounces));
      gl.uniform1i(rayU.uAdvanced,S.advanced?1:0);
      gl.bindVertexArray(quadVao);gl.drawArrays(gl.TRIANGLES,0,6);
    }
    gl.bindVertexArray(null);
    if(publish && !gl.isContextLost()){
      if(preview.width!==w){preview.width=w;preview.height=cv.height;}
      screen2d.drawImage(cv,0,0);
    }
  }
  function median(a){const b=[...a].sort((x,y)=>x-y);return b[Math.floor(b.length/2)];}
  const names=['Local','Ray tracing','Path tracing'];
  const status=document.querySelector('#status'),result=document.querySelector('#result');
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const onePixel=new Uint8Array(4);
  let measuring=false,lastKey='';
  function checkRun(){
    if(running && stop)throw Error('측정 중단');
    if(gl.isContextLost())throw Error('WebGL 연결 끊김');
  }
  async function timedDraw(mode){
    await frames();
    checkRun();
    if(timer){
      const q=gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
      draw(mode);
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      for(let i=0;i<300;i++){
        await new Promise(requestAnimationFrame);
        if(stop && running || gl.isContextLost()){gl.deleteQuery(q);checkRun();}
        if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){
          const disjoint=gl.getParameter(timer.GPU_DISJOINT_EXT);
          const ns=gl.getQueryParameter(q,gl.QUERY_RESULT);
          gl.deleteQuery(q);
          if(disjoint)throw Error('GPU 타이머가 중단되었습니다. 다시 측정하세요.');
          return ns/1e6;
        }
      }
      gl.deleteQuery(q);
      throw Error('GPU 타이머 응답이 없습니다. 다시 측정하세요.');
    }
    const start=performance.now();
    draw(mode);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,onePixel);
    return performance.now()-start;
  }
  async function measure(){
    if(measuring)return;measuring=true;
    const button=document.querySelector('#measure');button.disabled=auto.disabled=true;
    const controls=[...document.querySelectorAll('#ui input,#ui select')];
    controls.forEach(control=>{control.disabled=true;});
    result.textContent='같은 설정에서 방식별 1회 준비 + 5회 측정 중…';
    try{
      const rows=[];
      for(let mode=0;mode<3;mode++){
        await timedDraw(mode); // 셰이더 준비와 첫 렌더의 비용 제외
        const times=[];
        for(let trial=0;trial<5;trial++)times.push(await timedDraw(mode));
        rows.push(median(times));
      }
      const base=rows[0];
      result.innerHTML='<table><thead><tr><th>방식</th><th>중앙값</th><th>Local 대비</th></tr></thead><tbody>'+rows.map((v,i)=>`<tr><td>${names[i]}</td><td>${v.toFixed(2)} ms</td><td>${base>0?(v/base).toFixed(1)+'배':'—'}</td></tr>`).join('')+'</tbody></table>';
      status.textContent=`${timer?'GPU 실행 시간':'브라우저 동기화 포함'} · ${cv.width}×${cv.height} · Path ${S.samples}표본/픽셀 · 최대 ${S.bounces}회 반사 · ${S.advanced?'고급 효과 켬':'고급 효과 끔'}. 다른 기기에서도 같은 조건을 측정하세요.`;
    }catch(e){result.textContent=e.message;}
    finally{
      draw(Number(S.mode),true);
      lastKey=[S.mode,S.resolution,S.samples,S.bounces,S.advanced].join('|');
      controls.forEach(control=>{control.disabled=false;});
      button.disabled=auto.disabled=false;measuring=false;
    }
  }
  document.querySelector('#measure').addEventListener('click',measure);
  const auto=document.querySelector('#auto'), log=document.querySelector('#log');
  try{log.textContent=localStorage.getItem(keyName+'.log')||'';}catch{}
  const frames=()=>new Promise(requestAnimationFrame);
  let stop=false, running=false;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && running)stop=true;
  });
  auto.textContent='자동 측정 및 저장 (고정 화면)';
  const exportBtn=document.querySelector('#export');
  const evidenceKey=keyName+'.evidence';
  const saved=document.querySelector('#saved');
  function showExport(message){
    exportBtn.hidden=false;
    exportBtn.disabled=running || !evidence;
    if(saved)saved.textContent=message;
  }
  function capture(){
    draw(2);
    const canvas=document.createElement('canvas');
    canvas.width=Math.min(960,cv.width);canvas.height=canvas.width*9/16;
    canvas.getContext('2d').drawImage(cv,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',0.9);
  }
  let evidence=null;
  try{evidence=JSON.parse(localStorage.getItem(evidenceKey));}catch{}
  if(evidence && Array.isArray(evidence.pictures) && typeof evidence.log==='string'){
    log.textContent=evidence.log;
    document.querySelector('#device').value=evidence.device||'';
    document.querySelector('#power').value=evidence.power||'확인 불가';
    if(initialProfile.mode==="2")evidence.pictures.push(['새로고침 후 · '+document.querySelector('#profile').textContent,capture()]);
    showExport(initialProfile.mode==='2'?'저장 완료 · 새로고침 후 설정 적용됨':'기존 측정 결과를 불러왔습니다.');
  }else{
    evidence=null;
    showExport('이 브라우저에 저장된 이미지가 없습니다.');
  }
  exportBtn.onclick=async()=>{
    const c=document.createElement('canvas'),ctx=c.getContext('2d');
    const lines=evidence.log.split('\n');
    c.width=1060;c.height=220+lines.length*32+evidence.pictures.length*625;
    ctx.fillStyle='#101722';ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle='white';ctx.font='bold 32px sans-serif';
    ctx.fillText('7주차 실습 2   /   202421936 유락진',40,54);
    ctx.font='21px sans-serif';
    [location.href,evidence.date+' · '+navigator.platform,navigator.userAgent,...lines].forEach((line,i)=>ctx.fillText(line,40,98+32*i,980));
    let y=220+lines.length*32;
    for(const [title,src] of evidence.pictures){
      const img=new Image();img.src=src;await img.decode();
      ctx.fillStyle='#9adfff';ctx.fillText(title,40,y,980);
      ctx.drawImage(img,40,y+20,960,540);y+=625;
    }
    c.toBlob(blob=>{
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);
      a.download='week7-'+Date.now()+'.jpg';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    },'image/jpeg',0.94);
  };
  auto.onclick=async()=>{
    if(running){stop=true;auto.textContent='현재 측정 후 중단';return;}
    if(measuring)return;
    running=true;measuring=true;stop=false;
    const previous={...S}, oldLog=log.textContent, oldMessage=saved?.textContent;
    status.textContent='측정 중에는 화면이 고정됩니다. 탭을 벗어나면 중단됩니다.';
    const controls=[...document.querySelectorAll('#ui input,#ui select,#measure,#device,#power')];
    controls.forEach(c=>c.disabled=true);
    auto.textContent='중단';
    const trials=[[640,8,2,true],[320,4,1,false],[640,8,2,false],[960,8,2,true],[1280,8,2,true],[1920,8,2,true],[640,16,2,true],[640,32,2,true],[640,8,3,true],[640,8,4,true]];
    showExport('측정 중 · 완료 후 저장할 수 있습니다.');
    const data=[], pictures=[];
    const format=p=>[p.resolution+'×'+p.resolution*9/16,p.samples,p.bounces,p.advanced?'ON':'OFF'].join('/');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'확인 불가';
    const device=document.querySelector('#device').value.trim()||navigator.platform;
    log.textContent=device+' · '+document.querySelector('#power').value+' · CPU 확인 불가\nGPU '+gpu+'\n'+(timer?'GPU':'동기화 포함')+' · Local / Ray / Path (ms)\n';
    try{
      for(const [w,s,b,a] of trials){
        if(stop)break;
        const config={resolution:String(w),samples:String(s),bounces:String(b),advanced:a,mode:'2'};
        const repeat=data.length===0?3:1;
        if(data.length>=3 && data[0].times[2]>100){log.textContent+='공통 조건 100 ms 초과로 고부하 생략\n';break;}
        if(data.some(r=>r.times[2]>100 && ((w>r.w && r.w>640)||(s>r.s && r.s>8)||(b>r.b && r.b>2)))){
          log.textContent+=format(config)+' · 이전 단계 100 ms 초과로 생략\n';
          continue;
        }
        Object.assign(S,config);
        result.textContent='측정 중 · '+format(config);
        await frames();
        const runs=[];
        for(let i=0;i<repeat;i++){
          result.textContent='측정 중 · '+format(config)+' · '+(i+1)+'/'+repeat;
          const row=[];
          for(let m=0;m<3;m++){
            await timedDraw(m);
            const values=[];
            for(let t=0;t<5;t++){
              if(stop)throw Error('사용자 중단');
              values.push(await timedDraw(m));
              if(gl.isContextLost())throw Error('WebGL 연결 끊김');
            }
            row.push(median(values));
          }
          runs.push(row);
          await frames();
        }
        const times=[0,1,2].map(m=>median(runs.map(r=>r[m])));
        checkRun();
        pictures.push([format(config)+" · Path tracing",capture()]);
        data.push({config,w,s,b,times,score:a?4*Math.log2(w/640)+Math.log2(s/8)+0.4*(b-2)+2:w/640});
        log.textContent+=format(config)+' · '+times.map(v=>v.toFixed(2)).join(' / ')+' ('+repeat+'회)\n';
      }
      if(stop)throw Error('사용자 중단');
      const valid=data.filter(r=>r.times[2]<=100);
      const best=valid.length?valid.sort((x,y)=>y.score-x.score)[0]:data.sort((x,y)=>x.times[2]-y.times[2])[0];
      log.textContent+=(valid.length?'선택':'100 ms 초과 · 최단 시간')+' · '+format(best.config);
      localStorage.setItem(evidenceKey,JSON.stringify({device,power:document.querySelector('#power').value,log:log.textContent,pictures,date:new Date().toLocaleString()}));
      localStorage.setItem(keyName+'.log',log.textContent);
      localStorage.setItem(keyName,JSON.stringify(best.config));
      evidence=JSON.parse(localStorage.getItem(evidenceKey));
      apply(best.config);
      result.textContent='저장 완료 · 새로고침으로 자동 적용을 확인하세요.';
      document.querySelector('#profile').textContent='저장된 실측 설정 · '+format(best.config);
    }catch(e){apply(previous);log.textContent=oldLog;if(saved)saved.textContent=oldMessage;result.textContent=e.message+' · 이전 설정 유지';}
    finally{
      draw(Number(S.mode),true);lastKey=[S.mode,S.resolution,S.samples,S.bounces,S.advanced].join('|');
      controls.forEach(c=>c.disabled=false);measuring=false;running=false;
      showExport(result.textContent.startsWith('저장 완료')?'저장 완료 · 새로고침하면 자동 적용 화면도 포함됩니다.':oldMessage);
      auto.textContent='자동 측정 및 저장 (고정 화면)';
      status.textContent='측정 기록은 이 브라우저에만 저장됩니다.';
    }
  };
  D.loop(()=>{
    if(measuring||document.hidden)return;
    const key=[S.mode,S.resolution,S.samples,S.bounces,S.advanced].join('|');
    if(key===lastKey)return;
    lastKey=key;draw(Number(S.mode),true);
    status.textContent=Number(S.mode)===0?'삼각형 래스터화 + local 직접광: 다른 물체의 그림자가 없습니다.':Number(S.mode)===1?'Ray tracing: 그림자 광선과 선택한 경우 거울 반사·유리 굴절을 계산합니다.':'Path tracing: 여러 경로의 확산 반사와 선택한 경우 거울·유리 경로를 계산합니다.';
    result.textContent='설정이 바뀌었습니다. 「세 방식 측정」을 눌러 같은 조건의 값을 다시 구하세요.';
  });
})();
