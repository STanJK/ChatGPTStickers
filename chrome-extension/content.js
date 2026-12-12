/* TAGP avatar P0. Local Canvas 2D + bundled WebP; no page API access or remote code execution. */
(function contentMain(){
  "use strict";
  const C=TAGPCore, registry=new Map(), meshes=new Map([["crt",C.mesh(C.crt)]]), textures=new Map();
  const STORE="tagp.renderer.", SIZE=184, VERSION="0.2.2";
  const usesVxl=s=>s.renderer==="vxl"||s.renderer==="hybrid";
  let vxlBackend=null,vxlLoadToken=0;const vxlMeshes=new Map(),vxlPending=new Map();let vxlInfo={status:"idle",source:null,voxels:null,faces:null,error:null};
  const examinedHistory=new WeakSet(), markedFooters=new WeakMap();
  let assistantCount=0, selectorUsed="none", parseStatus="not scanned", framesDrawn=0, layoutStatus={};
  let state=C.normalizeShow({},registry),started=performance.now(),route=location.pathname,lastNode=null,lastLine=null,timer=0,latest=null,visible=false,raf=0,lastFrame=0,disposed=false;
  const host=document.createElement("div");
  host.setAttribute("data-tagp-avatar","p0");host.setAttribute("aria-hidden","true");host.dataset.tagpVersion=VERSION;host.dataset.tagpStatus=JSON.stringify({version:VERSION,phase:"boot"});
  Object.assign(host.style,{position:"fixed",top:"54%",transform:"translateY(-50%)",width:SIZE+"px",height:SIZE+"px",pointerEvents:"none",zIndex:"100",display:"none",background:"transparent"});
  const shadow=host.attachShadow({mode:"closed"});
  const stage=document.createElement("div");
  Object.assign(stage.style,{position:"relative",width:"100%",height:"100%",overflow:"hidden",background:"transparent",pointerEvents:"none",contain:"layout paint"});
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:true});
  Object.assign(canvas.style,{position:"absolute",inset:"0",width:"100%",height:"100%"});
  const vxlCanvas=document.createElement("canvas"),vxlMessage=document.createElement("div");
  Object.assign(vxlCanvas.style,{position:"absolute",inset:"0",width:"100%",height:"100%",display:"none"});
  Object.assign(vxlMessage.style,{position:"absolute",left:"4px",right:"4px",top:"50%",transform:"translateY(-50%)",textAlign:"center",color:"#a9c5b8",font:"12px/1.4 system-ui",textShadow:"0 1px 2px #000",display:"none"});
  const direct=document.createElement("div"),img=document.createElement("img"),glyph=document.createElement("span"),symbol=document.createElement("span");
  Object.assign(direct.style,{position:"absolute",left:"50%",top:"56%",width:"118px",height:"118px",display:"none",alignItems:"center",justifyContent:"center",transformOrigin:"center"});
  Object.assign(img.style,{width:"100%",height:"100%",objectFit:"contain",display:"none"});
  Object.assign(glyph.style,{display:"none",fontSize:"86px",lineHeight:"1",fontFamily:"system-ui, sans-serif",whiteSpace:"nowrap"});
  Object.assign(symbol.style,{position:"absolute",left:"50%",top:"9px",font:"700 28px/1 system-ui, sans-serif",color:"white",textShadow:"0 1px 3px #333",whiteSpace:"nowrap",opacity:"0"});
  direct.append(img,glyph);stage.append(canvas,vxlCanvas,direct,vxlMessage,symbol);shadow.append(stage);document.body.append(host);
  if(!ctx){host.dataset.tagpStatus=JSON.stringify({version:VERSION,error:"Canvas 2D unavailable"});return}
  const hud=document.createElement("div");
  hud.setAttribute("data-tagp-debug-hud","p0");
  Object.assign(hud.style,{position:"fixed",right:"12px",top:"12px",zIndex:"2147483647",pointerEvents:"none",display:"none",maxWidth:"340px"});
  const hudShadow=hud.attachShadow({mode:"closed"}),hudText=document.createElement("pre");
  Object.assign(hudText.style,{margin:"0",padding:"12px",background:"#121820ed",color:"#b4efd1",border:"1px solid #547868",borderRadius:"8px",font:"12px/1.5 monospace",whiteSpace:"pre-wrap",overflowWrap:"anywhere"});
  hudShadow.append(hudText);document.body.append(hud);
  function debugStatus(){
    const status={version:VERSION,footers:document.documentElement.dataset.tagpShowFooters==="1"?"shown":"collapsed",...layoutStatus,assistantCount,selector:selectorUsed,parser:parseStatus,renderer:state.renderer,asset:state.asset||null,vxl:usesVxl(state)?vxlInfo.status:null,attachment:state.attachment?JSON.stringify(state.attachment):null,scene:JSON.stringify(state.layout),symbolMotion:JSON.stringify(state.symbolMotion),vxlSource:vxlInfo.source,vxlVoxels:vxlInfo.voxels,vxlFaces:vxlInfo.faces,vxlError:vxlInfo.error,sticker:state.sticker||null,texture:state.sticker?(state.renderer==="sticker"?(img.complete?(img.naturalWidth?"ready":"failed"):"loading"):(textures.get(state.sticker)?.failed?"failed":textures.get(state.sticker)?.bitmap?"ready":"loading")):null,registry:registry.size,frames:framesDrawn};
    const data=JSON.stringify(status);
    if(host.dataset.tagpStatus!==data)host.dataset.tagpStatus=data;
    const on=host.dataset.tagpDebug==="1";
    hud.style.display=on?"block":"none";
    if(on){const report="TAGP "+VERSION+" / DEBUG\n"+Object.entries(status).map(([k,v])=>k+": "+(v??"-")).join("\n");if(hudText.textContent!==report)hudText.textContent=report}
  }
  function resizeCanvas(size){
    const dpr=Math.min(window.devicePixelRatio||1,2),pixels=Math.max(1,Math.round(size*dpr));
    if(canvas.width!==pixels||canvas.height!==pixels){canvas.width=pixels;canvas.height=pixels}
    ctx.setTransform(canvas.width/size,0,0,canvas.height/size,0,0);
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
  function setVxlInfo(info){
    vxlInfo={status:"idle",source:null,voxels:null,faces:null,error:null,...info};
    vxlMessage.textContent=info.status==="loading"?"Loading VXL…":info.status==="error"?"VXL unavailable":info.status==="context lost"?"WebGL context lost":"";
    vxlMessage.style.display=usesVxl(state)&&vxlMessage.textContent?"block":"none";
    vxlCanvas.style.visibility=info.status==="ready"?"visible":"hidden";
  }
  function acquireVxl(id){
    if(vxlMeshes.has(id))return Promise.resolve(vxlMeshes.get(id));
    if(vxlPending.has(id))return vxlPending.get(id);
    const pending=(async()=>{
      const response=await chrome.runtime.sendMessage({type:"tagp.vxl.load",asset:id});
      if(!response?.ok)throw Error(response?.error||"VXL loader unavailable");
      if(typeof response.base64!=="string"||response.base64.length>2800000)throw Error("VXL payload invalid");
      const bytes=Uint8Array.from(atob(response.base64),c=>c.charCodeAt(0));
      const model=TAGPVXL.decode(bytes),mesh=TAGPVXL.makeMesh(model),entry={mesh,source:response.source};
      vxlMeshes.set(id,entry);return entry;
    })();
    vxlPending.set(id,pending);
    pending.then(()=>vxlPending.delete(id),()=>vxlPending.delete(id));
    return pending;
  }
  async function activateVxl(id,token){
    setVxlInfo({status:"loading"});debugStatus();
    try{
      const entry=await acquireVxl(id);
      if(disposed||token!==vxlLoadToken||!usesVxl(state)||state.asset!==id)return;
      if(!vxlBackend)vxlBackend=TAGPVXL.createBackend(vxlCanvas);
      setVxlInfo({status:"ready",source:entry.source,voxels:entry.mesh.voxels,faces:entry.mesh.faces});
      if(state.renderer==="vxl")started=performance.now();
    }catch(e){
      if(disposed||token!==vxlLoadToken)return;
      setVxlInfo({status:"error",error:String(e.message).slice(0,240)});
      console.warn("TAGP: VXL load failed",e.message);
    }
    debugStatus();
  }
  function placeBox(el,p){
    Object.assign(el.style,{inset:"auto",left:(p.x-p.size/2)+"px",top:(p.y-p.size/2)+"px",width:p.size+"px",height:p.size+"px",transform:"none"});
  }
  function configureStage(s){
    const hybrid=s.renderer==="hybrid",l=s.layout;
    host.style.width=l.width+"px";host.style.height=l.height+"px";
    placeBox(canvas,l.body);
    placeBox(direct,l.body);
    glyph.style.fontSize=(l.body.size*86/118)+"px";
    const v=hybrid?l.attachment:l.body;
    placeBox(vxlCanvas,v);
    vxlMessage.style.top=v.y+"px";vxlMessage.style.left=Math.max(0,v.x-v.size/2)+"px";
    vxlMessage.style.right="auto";vxlMessage.style.width=Math.min(v.size,l.width)+"px";
    Object.assign(symbol.style,{left:l.symbol.x+"px",top:l.symbol.y+"px",fontSize:l.symbol.size+"px",transform:"translate(-50%,-50%)",transformOrigin:"center"});
  }
  function show(s){
    state=s;started=performance.now();lastFrame=0;const token=++vxlLoadToken,isVxl=s.renderer==="vxl";
    configureStage(s);
    const isDirect=s.renderer==="emoji"||s.renderer==="sticker";
    direct.style.display=isDirect?"flex":"none";
    canvas.style.display=isDirect||isVxl?"none":"block";
    vxlCanvas.style.display=usesVxl(s)?"block":"none";vxlMessage.style.display="none";
    glyph.style.display=s.renderer==="emoji"?"block":"none";
    img.style.display=s.renderer==="sticker"?"block":"none";
    glyph.textContent=s.renderer==="emoji"?s.emoji:"";
    if(s.renderer==="sticker"){img.src=chrome.runtime.getURL(C.assets[s.sticker]);img.alt=""}else img.removeAttribute("src");
    if(!isDirect&&!isVxl&&s.sticker)texture(s.sticker);
    if(usesVxl(s))void activateVxl(s.asset,token);else setVxlInfo({status:"idle"});
    symbol.textContent=s.symbol;symbol.style.opacity="0";
  }
  function shaded(c,a,d,angry){
    const v=parseInt(c.slice(1),16),rgb=[v>>16&255,v>>8&255,v&255],l=a===2?(d===1?1:.55):a===0?(d===1?.72:.8):(d===1?.88:.64);
    if(angry)rgb[0]=Math.min(255,rgb[0]*1.12+12),rgb[1]*=.83,rgb[2]*=.81;
    return "rgb("+rgb.map(x=>Math.round(x*l)).join(",")+")";
  }
  function drawModel(t,bob,yaw,size){
    const m=getMesh(state.renderer==="hybrid"?"crt":state.renderer),a=yaw*Math.PI/180,e=state.pitch*Math.PI/180;
    const ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e),view=[sa*ce,ca*ce,se],scale=size*.36/Math.max(m.radius,.5);
    const project=p=>{
      const [x,y,z]=p.map((v,i)=>v-m.center[i]);
      return [size*.5+scale*(x*ca-y*sa),size*.56+bob+scale*((x*sa+y*ca)*se-z*ce)];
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
  function drawVxl(yaw,pitch,bob,size){
    const entry=vxlMeshes.get(state.asset);
    if(!vxlBackend||!entry||vxlInfo.status==="error")return;
    try{
      const ok=vxlBackend.draw(entry.mesh,yaw,pitch,bob,size,window.devicePixelRatio||1);
      if(ok&&vxlInfo.status==="context lost")setVxlInfo({...vxlInfo,status:"ready"});
      else if(!ok&&vxlInfo.status!=="context lost")setVxlInfo({...vxlInfo,status:"context lost"});
    }catch(e){setVxlInfo({...vxlInfo,status:"error",error:String(e.message).slice(0,240)})}
  }
  function frame(now){
    raf=0;
    if(disposed||!visible||document.hidden)return;
    if(now-lastFrame>=1000/30){
      lastFrame=now;framesDrawn++;
      const t=(now-started)/1000,bob=state.floatAmplitude*Math.sin(t*2*Math.PI*state.floatSpeed);
      const angle=state.spin?t*state.rotationSpeed:0,size=state.layout.body.size;
      if(state.renderer==="emoji"||state.renderer==="sticker"){
        direct.style.transform="translateY("+bob+"px) rotate("+angle+"deg)";
      }else if(state.renderer==="vxl"){
        vxlCanvas.style.transform="translateY("+bob+"px)";
        drawVxl(state.yaw+angle,state.pitch,0,size);
      }else{
        canvas.style.transform="translateY("+bob+"px)";
        resizeCanvas(size);ctx.clearRect(0,0,size,size);drawModel(t,0,state.yaw+angle,size);
        if(state.renderer==="hybrid"){
          const a=C.attachmentPose(state.attachment,t,bob);
          vxlCanvas.style.transform="translateY("+a.bob+"px)";
          drawVxl(a.yaw,a.pitch,0,state.layout.attachment.size);
        }
      }
      const p=state.symbolLoop?t%4.8:t,opacity=p<.25?p/.25:p<.65?1:p<1.8?1-(p-.65)/1.15:0,sp=C.symbolPose(state.symbolMotion,t,bob);
      symbol.style.opacity=state.symbol?String(Math.max(0,Math.min(1,opacity))):"0";
      symbol.style.transform="translate(-50%,-50%) translateY("+(12-22*Math.min(p/1.8,1)+sp.bob)+"px) rotate("+sp.angle+"deg)";
    }
    raf=requestAnimationFrame(frame);
  }
  function wake(){if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(frame)}
  function position(){
    if(!host.isConnected&&document.body)document.body.append(host);
    if(!hud.isConnected&&document.body)document.body.append(hud);
    const vw=window.innerWidth,vh=window.innerHeight;
    const candidates=[];
    const add=(el,source)=>{
      if(!el)return;
      const r=el.getBoundingClientRect();
      // Skip zero-width nodes, full-page wrappers and off-screen sidebars.
      if(r.width<180||r.width>Math.min(1100,vw*.82)||r.right<vw*.45||r.left<0||r.right>vw+2)return;
      candidates.push({right:r.right,source,width:r.width});
    };
    if(latest){
      for(const el of latest.querySelectorAll(".markdown,[data-message-content]"))add(el,"message content");
      add(latest,"assistant container");
    }
    const composer=document.querySelector("main #prompt-textarea,#prompt-textarea,main [contenteditable='true'][role='textbox']");
    if(composer){
      let el=composer;
      // Composer's bounded ancestors give a stable layout anchor for short/new chats.
      for(let i=0;el&&i<8;i++,el=el.parentElement){
        if(el===document.body||el.tagName==="MAIN")break;
        add(el,"composer");
        if(el.tagName==="FORM")break;
      }
    }
    candidates.sort((a,b)=>b.right-a.right);
    const anchor=candidates[0],right=vw-24,left=anchor?Math.max(anchor.right,vw*.5)+18:vw,gap=right-left;
    const forced=host.dataset.tagpForce==="1",w=state.layout.width,h=state.layout.height;
    const reason=forced?"forced":!anchor?"no bounded layout anchor":vh<h+80?"viewport too short":gap<w+12?"insufficient right gutter":"visible";
    visible=forced||reason==="visible";
    host.style.display=visible?"block":"none";
    if(visible){host.style.left=(forced?Math.max(0,vw-w-36):left+(gap-w)/2)+"px";wake()}
    else if(raf){cancelAnimationFrame(raf);raf=0}
    layoutStatus={visible,reason,viewport:vw+"x"+vh,anchor:anchor?.source||"none",anchorRight:anchor?Math.round(anchor.right):null,gap:anchor?Math.round(gap):null,requiredGap:w+12,stage:w+"x"+h};
  }
  function installProfile(p,persist){
    const old=registry.get(p.id);
    if(old){if(JSON.stringify(old)!==JSON.stringify(p))throw Error("immutable renderer conflict");return}
    if(registry.size>=32)throw Error("registry quota");
    registry.set(p.id,p);
    if(persist)chrome.storage.local.set({[STORE+p.id]:p}).catch(()=>console.warn("TAGP: renderer persistence failed"));
  }
  function findLatestResponse(){
    // Prefer the observed top-level response wrapper; retain legacy selectors.
    const selectors=["[data-final-response]",'[data-message-author-role="assistant"]','[data-turn="assistant"]'];
    for(const selector of selectors){
      const all=Array.from(document.querySelectorAll(selector));
      const nodes=all.filter(el=>!el.parentElement?.closest(selector)&&!el.closest('[hidden],[aria-hidden="true"]'));
      if(nodes.length)return {nodes,selector};
    }
    return {nodes:[],selector:"none"};
  }
  function trailingParagraph(body){
    const paragraphs=Array.from(body.querySelectorAll("p")),p=paragraphs.at(-1);
    if(!p||p.closest("pre,blockquote,li,table")||p.querySelector("a,button,input,textarea,select,img,svg,iframe,code"))return null;
    try{
      const tail=body.ownerDocument.createRange();tail.setStartAfter(p);tail.setEnd(body,body.childNodes.length);
      if(tail.toString().trim())return null;
    }catch{return null}
    // textContent avoids soft wrapping / layout-generated line breaks in streamed text.
    for(const candidate of [p.textContent,p.innerText]){
      const raw=(candidate||"").trim();
      if(!raw.startsWith("TAGP/1 "))continue;
      try{const parsed=C.parseTrailer(raw);if(parsed&&parsed.line===raw)return {p,parsed}}catch{}
    }
    return null;
  }
  function readFooter(node){
    const bodies=Array.from(node.querySelectorAll(".markdown,[data-message-content]"));
    const body=node.querySelector("[data-response-body]")||bodies[bodies.length-1]||node;
    const found=trailingParagraph(body);
    if(found)return {...found.parsed,body};
    // Legacy raw text fallback, but never execute a trailing quoted/code example.
    const parsed=C.parseTrailer(body.innerText||"");
    if(!parsed)return null;
    const excluded=Array.from(body.querySelectorAll("pre,blockquote"));
    if(excluded.some(el=>[(el.innerText||"").trim(),(el.textContent||"").trim()].some(t=>t.endsWith(parsed.line))))return null;
    return {...parsed,body};
  }
  function footerElement(parsed){
    const found=trailingParagraph(parsed.body);
    return found&&found.parsed.line===parsed.line?found.p:null;
  }
  function collapseFooter(parsed){
    const p=footerElement(parsed);
    if(!p)return false;
    markedFooters.set(p,{line:parsed.line,body:parsed.body});
    p.dataset.tagpFooter="1";
    return true;
  }
  function clearChangedFooters(){
    for(const p of document.querySelectorAll('[data-tagp-footer="1"]')){
      const entry=markedFooters.get(p);
      if(!entry||footerElement(entry)!==p){delete p.dataset.tagpFooter;markedFooters.delete(p)}
    }
  }
  function collapseHistory(nodes){
    for(const node of nodes){
      if(examinedHistory.has(node))continue;
      examinedHistory.add(node);
      try{
        const parsed=readFooter(node);
        if(!parsed)continue;
        // Validate, but never apply or register a historical command.
        C.transaction(parsed.command,registry);
        collapseFooter(parsed);
      }catch{}
    }
  }
  function scan(){
    if(disposed)return;
    if(location.pathname!==route){route=location.pathname;lastNode=null;lastLine=null;latest=null;parseStatus="route changed";show(C.normalizeShow({},registry))}
    const result=findLatestResponse(),nodes=result.nodes;
    selectorUsed=result.selector;
    assistantCount=nodes.length;latest=nodes.length?nodes[nodes.length-1]:null;
    position();
    clearChangedFooters();
    collapseHistory(nodes.slice(0,-1));
    if(!latest){parseStatus="no assistant message";debugStatus();return}
    let parsed;
    try{parsed=readFooter(latest)}catch{parseStatus="invalid or streaming JSON";debugStatus();return}
    if(!parsed){parseStatus="no trailing TAGP/1";debugStatus();return}
    if(lastNode===latest&&lastLine===parsed.line){
      if(parseStatus==="accepted show"||parseStatus==="accepted register")collapseFooter(parsed);
      debugStatus();return
    }
    lastNode=latest;lastLine=parsed.line;
    try{
      const tx=C.transaction(parsed.command,registry);
      if(tx.registered)installProfile(tx.registered,true);
      if(tx.state){show(tx.state);position()}
      parseStatus=tx.state?"accepted show":"accepted register";
      collapseFooter(parsed);
    }catch(e){parseStatus="rejected: "+e.message;console.warn("TAGP: rejected invalid footer",e.message)}
    debugStatus();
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
    show(C.normalizeShow({},registry));scan();
    const observer=new MutationObserver(records=>{if(records.some(r=>!host.contains(r.target)&&!hud.contains(r.target)))schedule()});
    observer.observe(document.body,{subtree:true,childList:true,characterData:true});
    const poll=setInterval(scan,700);
    const resize=()=>{position();debugStatus()},visibility=()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0}else wake()};
    const keydown=e=>{
      if(!e.altKey||!e.shiftKey||e.repeat)return;
      if(e.code==="KeyT"){host.dataset.tagpDebug=host.dataset.tagpDebug==="1"?"0":"1";debugStatus()}
      if(e.code==="KeyY"){const root=document.documentElement;root.dataset.tagpShowFooters=root.dataset.tagpShowFooters==="1"?"0":"1";debugStatus()}
    };
    window.addEventListener("keydown",keydown);
    window.addEventListener("resize",resize);document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pagehide",e=>{if(e.persisted)return;disposed=true;observer.disconnect();clearInterval(poll);clearTimeout(timer);if(raf)cancelAnimationFrame(raf);for(const s of textures.values())s.bitmap?.close();vxlBackend?.dispose();window.removeEventListener("keydown",keydown);window.removeEventListener("resize",resize);document.removeEventListener("visibilitychange",visibility)},{once:true});
  }
  void init();
})();
