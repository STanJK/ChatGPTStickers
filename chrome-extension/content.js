/* TAGP avatar P0. Local Canvas 2D + bundled WebP; no page API access or remote code execution. */
(function contentMain(){
  "use strict";
  const C=TAGPCore, registry=new Map(), meshes=new Map([["crt",C.mesh(C.crt)]]), textures=new Map();
  const STORE="tagp.renderer.", SIZE=184;
  let state={...C.defaultState},started=performance.now(),route=location.pathname,lastNode=null,lastLine=null,timer=0,latest=null,visible=false,raf=0,lastFrame=0,disposed=false;
  const host=document.createElement("div");
  host.setAttribute("data-tagp-avatar","p0");host.setAttribute("aria-hidden","true");
  Object.assign(host.style,{position:"fixed",top:"54%",transform:"translateY(-50%)",width:SIZE+"px",height:SIZE+"px",pointerEvents:"none",zIndex:"100",display:"none",background:"transparent"});
  const shadow=host.attachShadow({mode:"closed"});
  const stage=document.createElement("div");
  Object.assign(stage.style,{position:"relative",width:"100%",height:"100%",overflow:"hidden",background:"transparent",pointerEvents:"none",contain:"layout paint"});
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:true});
  Object.assign(canvas.style,{position:"absolute",inset:"0",width:"100%",height:"100%"});
  const direct=document.createElement("div"),img=document.createElement("img"),glyph=document.createElement("span"),symbol=document.createElement("span");
  Object.assign(direct.style,{position:"absolute",left:"50%",top:"56%",width:"118px",height:"118px",display:"none",alignItems:"center",justifyContent:"center",transformOrigin:"center"});
  Object.assign(img.style,{width:"100%",height:"100%",objectFit:"contain",display:"none"});
  Object.assign(glyph.style,{display:"none",fontSize:"86px",lineHeight:"1",fontFamily:"system-ui, sans-serif",whiteSpace:"nowrap"});
  Object.assign(symbol.style,{position:"absolute",left:"50%",top:"9px",font:"700 28px/1 system-ui, sans-serif",color:"white",textShadow:"0 1px 3px #333",whiteSpace:"nowrap",opacity:"0"});
  direct.append(img,glyph);stage.append(canvas,direct,symbol);shadow.append(stage);document.body.append(host);
  if(!ctx){host.remove();return}
  function resizeCanvas(){
    const dpr=Math.min(window.devicePixelRatio||1,2),pixels=Math.round(SIZE*dpr);
    if(canvas.width!==pixels||canvas.height!==pixels){canvas.width=pixels;canvas.height=pixels}
    ctx.setTransform(canvas.width/SIZE,0,0,canvas.height/SIZE,0,0);
  }
  function getMesh(id){if(!meshes.has(id))meshes.set(id,C.mesh(registry.get(id)));return meshes.get(id)}
  function texture(id){
    if(!id)return null;
    if(!textures.has(id)){
      const slot={bitmap:null};textures.set(id,slot);
      fetch(chrome.runtime.getURL(C.assets[id])).then(r=>{if(!r.ok)throw Error("asset");return r.blob()}).then(b=>createImageBitmap(b)).then(b=>{slot.bitmap=b}).catch(()=>{slot.failed=true});
    }
    return textures.get(id).bitmap;
  }
  function show(s){
    state=s;started=performance.now();lastFrame=0;
    const isDirect=s.renderer==="emoji"||s.renderer==="sticker";
    direct.style.display=isDirect?"flex":"none";
    canvas.style.display=isDirect?"none":"block";
    glyph.style.display=s.renderer==="emoji"?"block":"none";
    img.style.display=s.renderer==="sticker"?"block":"none";
    glyph.textContent=s.renderer==="emoji"?s.emoji:"";
    if(s.renderer==="sticker"){img.src=chrome.runtime.getURL(C.assets[s.sticker]);img.alt=""}else img.removeAttribute("src");
    if(!isDirect&&s.sticker)texture(s.sticker);
    symbol.textContent=s.symbol;symbol.style.opacity="0";
  }
  function shaded(c,a,d,angry){
    const v=parseInt(c.slice(1),16),rgb=[v>>16&255,v>>8&255,v&255],l=a===2?(d===1?1:.55):a===0?(d===1?.72:.8):(d===1?.88:.64);
    if(angry)rgb[0]=Math.min(255,rgb[0]*1.12+12),rgb[1]*=.83,rgb[2]*=.81;
    return "rgb("+rgb.map(x=>Math.round(x*l)).join(",")+")";
  }
  function drawModel(t,bob,yaw){
    const m=getMesh(state.renderer),a=yaw*Math.PI/180,e=state.pitch*Math.PI/180;
    const ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e),view=[sa*ce,ca*ce,se],scale=SIZE*.36/Math.max(m.radius,.5);
    const project=p=>{
      const [x,y,z]=p.map((v,i)=>v-m.center[i]);
      return [SIZE*.5+scale*(x*ca-y*sa),SIZE*.56+bob+scale*((x*sa+y*ca)*se-z*ce)];
    };
    const depth=p=>p.reduce((s,v,i)=>s+v*view[i],0);
    const queue=m.faces.filter(f=>view[f.a]*f.d>1e-6).map(f=>({f,z:depth(f.center)}));
    if(m.screen&&view[1]>1e-6){
      const [x,y,z,w,h]=m.screen;
      queue.push({screen:true,z:depth([x+w/2,y,z+h/2])+0.001});
    }
    queue.sort((x,y)=>x.z-y.z);
    const angry=state.emotion==="angry";
    for(const q of queue){
      if(q.screen){
        const [x,y,z,w,h]=m.screen,p=project([x,y,z+h]),u=project([x+w,y,z+h]),v=project([x,y,z]);
        ctx.save();ctx.transform((u[0]-p[0])/w,(u[1]-p[1])/w,(v[0]-p[0])/h,(v[1]-p[1])/h,p[0],p[1]);
        ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
        ctx.fillStyle=angry?"#392526":"#192b27";ctx.fillRect(0,0,w,h);
        const bitmap=texture(state.sticker);
        if(bitmap){
          const f=Math.min(w/bitmap.width,h/bitmap.height),dw=bitmap.width*f,dh=bitmap.height*f;
          ctx.imageSmoothingEnabled=true;ctx.drawImage(bitmap,(w-dw)/2,(h-dh)/2,dw,dh);
        }else if(state.emoji){
          ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";ctx.font=Math.min(w,h)*.8+"px system-ui, sans-serif";
          ctx.fillText(state.emoji,w/2,h/2,w*.92);
        }else{
          ctx.fillStyle=angry?"#ff9980":"#6ada8e";
          if(angry){
            ctx.beginPath();ctx.moveTo(w*.18,h*.16);ctx.lineTo(w*.4,h*.38);ctx.lineTo(w*.4,h*.66);ctx.lineTo(w*.18,h*.66);ctx.closePath();ctx.fill();
            ctx.beginPath();ctx.moveTo(w*.6,h*.38);ctx.lineTo(w*.82,h*.16);ctx.lineTo(w*.82,h*.66);ctx.lineTo(w*.6,h*.66);ctx.closePath();ctx.fill();
          }else{ctx.fillRect(w*.2,h*.07,w*.2,h*.59);ctx.fillRect(w*.6,h*.07,w*.2,h*.59)}
          ctx.fillStyle=angry?"#d66d5f":"#397957";ctx.fillRect(w*.42,h*.76,w*.16,h*.15);
        }
        ctx.restore();continue;
      }
      const f=q.f,pts=f.points.map(project),fill=shaded(f.c,f.a,f.d,angry);
      ctx.beginPath();ctx.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)ctx.lineTo(...pts[i]);ctx.closePath();
      ctx.fillStyle=fill;ctx.strokeStyle=fill;ctx.lineWidth=.35;ctx.fill();ctx.stroke();
    }
  }
  function frame(now){
    raf=0;
    if(disposed||!visible||document.hidden)return;
    if(now-lastFrame>=1000/30){
      lastFrame=now;
      const t=(now-started)/1000,bob=state.floatAmplitude*Math.sin(t*2*Math.PI*state.floatSpeed);
      const angle=state.spin?t*state.rotationSpeed:0;
      if(state.renderer==="emoji"||state.renderer==="sticker"){
        direct.style.transform="translate(-50%,-50%) translateY("+bob+"px) rotate("+angle+"deg)";
      }else{
        resizeCanvas();ctx.clearRect(0,0,SIZE,SIZE);drawModel(t,bob,state.yaw+angle);
      }
      const p=state.symbolLoop?t%4.8:t,opacity=p<.25?p/.25:p<.65?1:p<1.8?1-(p-.65)/1.15:0;
      symbol.style.opacity=state.symbol?String(Math.max(0,Math.min(1,opacity))):"0";
      symbol.style.transform="translateX(-50%) translateY("+(12-22*Math.min(p/1.8,1)+bob)+"px)";
    }
    raf=requestAnimationFrame(frame);
  }
  function wake(){if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(frame)}
  function position(){
    if(!host.isConnected&&document.body)document.body.append(host);
    const content=latest&&(latest.querySelector(".markdown")||latest);
    const bounds=content&&content.getBoundingClientRect();
    const left=bounds?Math.max(bounds.right,innerWidth*.5)+18:innerWidth;
    const right=innerWidth-24,gap=right-left;
    visible=!!bounds&&gap>=SIZE+12&&innerHeight>=SIZE+80;
    host.style.display=visible?"block":"none";
    if(visible){host.style.left=(left+(gap-SIZE)/2)+"px";wake()}
  }
  function installProfile(p,persist){
    const old=registry.get(p.id);
    if(old){if(JSON.stringify(old)!==JSON.stringify(p))throw Error("immutable renderer conflict");return}
    if(registry.size>=32)throw Error("registry quota");
    registry.set(p.id,p);
    if(persist)chrome.storage.local.set({[STORE+p.id]:p}).catch(()=>console.warn("TAGP: renderer persistence failed"));
  }
  function scan(){
    if(disposed)return;
    if(location.pathname!==route){route=location.pathname;lastNode=null;lastLine=null;latest=null;show({...C.defaultState})}
    const nodes=document.querySelectorAll('[data-message-author-role="assistant"]');
    latest=nodes.length?nodes[nodes.length-1]:null;
    position();
    if(!latest)return;
    // Only examine the last rendered assistant message, not the user's input or hidden network data.
    const text=latest.innerText||"";
    let parsed;
    try{parsed=C.parseTrailer(text)}catch{return} // partial streaming/invalid footer
    if(!parsed)return;
    if(lastNode===latest&&lastLine===parsed.line)return;
    lastNode=latest;lastLine=parsed.line;
    try{
      const tx=C.transaction(parsed.command,registry);
      if(tx.registered)installProfile(tx.registered,true);
      if(tx.state)show(tx.state);
    }catch(e){console.warn("TAGP: rejected invalid footer",e.message)}
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(scan,220)}
  async function init(){
    try{
      const data=await chrome.storage.local.get(null);
      for(const [k,v] of Object.entries(data)){
        if(!k.startsWith(STORE))continue;
        try{const p=C.normalizeRenderer(v);if(k===STORE+p.id)installProfile(p,false)}catch{}
      }
    }catch{console.warn("TAGP: registry unavailable")}
    show({...C.defaultState});scan();
    const observer=new MutationObserver(records=>{if(records.some(r=>!host.contains(r.target)))schedule()});
    observer.observe(document.body,{subtree:true,childList:true,characterData:true});
    const poll=setInterval(scan,700);
    const resize=()=>position(),visibility=()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0}else wake()};
    window.addEventListener("resize",resize);document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pagehide",e=>{if(e.persisted)return;disposed=true;observer.disconnect();clearInterval(poll);clearTimeout(timer);if(raf)cancelAnimationFrame(raf);for(const s of textures.values())s.bitmap?.close();window.removeEventListener("resize",resize);document.removeEventListener("visibilitychange",visibility)},{once:true});
  }
  void init();
})();
