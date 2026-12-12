/* TAGP P0: finite declarative renderer profiles; never executes response text as code. */
const TAGPCore = (function buildCore(){
  "use strict";
  const assets=Object.freeze({
    anon:"stickers/anon/reaction-q5.webp",
    anon2:"stickers/anon2/reaction-q15.webp",
    "anon2-inline":"stickers/anon2/inline-q12.webp",
    tinyengi:"stickers/tinyengi-q80.webp",
    jensenwtf:"stickers/jensenwtf.webp"
  });
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const obj=o=>o!==null&&typeof o==="object"&&!Array.isArray(o);
  const fail=m=>{throw new Error(m)};
  function fields(o,allowed){if(!obj(o)||Object.keys(o).some(k=>!allowed.includes(k)))fail("invalid fields")}
  function num(x,lo,hi){if(typeof x!=="number"||!Number.isFinite(x)||x<lo||x>hi)fail("numeric bound");return x}
  function integer(x,lo,hi){num(x,lo,hi);if(!Number.isInteger(x))fail("integer required");return x}
  function str(x,max){if(typeof x!=="string"||Array.from(x).length>max||/[\u0000-\u001f\u007f]/.test(x))fail("invalid text");return x}
  const color=x=>{if(typeof x!=="string"||!/^#[0-9a-f]{6}$/i.test(x))fail("invalid color");return x.toLowerCase()};
  const defaultState=Object.freeze({renderer:"crt",asset:"",attachment:null,layout:null,symbolMotion:null,emoji:"",sticker:"",symbol:"",symbolLoop:false,spin:false,rotationSpeed:45,floatSpeed:.25,floatAmplitude:5,yaw:30,pitch:30,emotion:"neutral"});
  const builtinIds=new Set(["crt","emoji","sticker","vxl","hybrid"]);
  const customId=/^[a-z][a-z0-9_-]{0,31}@[1-9][0-9]{0,5}$/;
  function parseTrailer(text){
    if(typeof text!=="string")return null;
    // JSON may span visual or actual line breaks; accept a complete final command only.
    const lines=text.trimEnd().split(/\r?\n/);
    let start=lines.length-1;
    while(start>=0&&!/^\s*TAGP\/1\s+/.test(lines[start]))start--;
    if(start<0)return null;
    const last=lines.slice(start).join("\n").trim();
    if(start<lines.length-1&&!last.endsWith("}"))return null;
    if(last.length>16384)fail("command too large");
    const cmd=JSON.parse(last.replace(/^TAGP\/1\s+/,""));
    fields(cmd,["register","show"]);
    if(!own(cmd,"register")&&!own(cmd,"show"))fail("empty command");
    return {line:last,command:cmd};
  }
  const attachmentDefaults=Object.freeze({spin:true,rotationSpeed:35,yaw:30,pitch:30,floatSpeed:.35,floatAmplitude:3,scale:1,inheritBob:true});
  function normalizeAttachment(raw){
    if(raw===null)return {...attachmentDefaults};
    fields(raw,Object.keys(attachmentDefaults));
    const a={...attachmentDefaults,...raw};
    if(typeof a.spin!=="boolean"||typeof a.inheritBob!=="boolean")fail("attachment boolean required");
    num(a.rotationSpeed,-180,180);num(a.yaw,-360,360);num(a.pitch,5,85);
    num(a.floatSpeed,0,2);num(a.floatAmplitude,0,8);num(a.scale,.55,1.1);
    return a;
  }
  function attachmentPose(a,t,parentBob){
    return {yaw:a.yaw+(a.spin?t*a.rotationSpeed:0),pitch:a.pitch,
      bob:(a.inheritBob===false?0:parentBob)+a.floatAmplitude*Math.sin(t*2*Math.PI*a.floatSpeed),size:Math.round(150*a.scale)};
  }
  // Stage-local CSS pixels; model coordinates denote the center of a square render box.
  function normalizeLayout(raw,s){
    const hybrid=s.renderer==="hybrid",direct=s.renderer==="emoji"||s.renderer==="sticker";
    const defaults={width:184,height:hybrid?300:184};
    if(raw===null)raw={};
    fields(raw,["width","height","body","attachment","symbol"]);
    const width=num(own(raw,"width")?raw.width:defaults.width,80,420);
    const height=num(own(raw,"height")?raw.height:defaults.height,80,480);
    const part=(key,base,min,max)=>{
      const patch=own(raw,key)?raw[key]:{};
      fields(patch,["x","y","size"]);
      const p={...base,...patch};
      num(p.x,0,width);num(p.y,0,height);num(p.size,min,max);
      return p;
    };
    const body=part("body",{x:width/2,y:height*(hybrid?208/300:direct?.56:.5),size:direct?118:184},24,320);
    const symbol=part("symbol",{x:width/2,y:height*(hybrid?37/300:23/184),size:28},8,96);
    if(!hybrid&&own(raw,"attachment"))fail("attachment layout requires hybrid renderer");
    const attachment=hybrid?part("attachment",{x:width/2,y:height*92/300,size:Math.round(150*s.attachment.scale)},24,260):null;
    return {width,height,body,attachment,symbol};
  }
  const symbolMotionDefaults=Object.freeze({spin:false,rotationSpeed:45,floatSpeed:0,floatAmplitude:0,inheritBob:true});
  function normalizeSymbolMotion(raw){
    if(raw===null)raw={};
    fields(raw,Object.keys(symbolMotionDefaults));
    const s={...symbolMotionDefaults,...raw};
    if(typeof s.spin!=="boolean"||typeof s.inheritBob!=="boolean")fail("symbol boolean required");
    num(s.rotationSpeed,-180,180);num(s.floatSpeed,0,2);num(s.floatAmplitude,0,18);
    return s;
  }
  function symbolPose(s,t,parentBob){
    return {angle:s.spin?t*s.rotationSpeed:0,bob:(s.inheritBob?parentBob:0)+s.floatAmplitude*Math.sin(t*2*Math.PI*s.floatSpeed)};
  }
  function normalizeShow(raw,registry){
    fields(raw,Object.keys(defaultState));
    const s={...defaultState,...raw};
    if(typeof s.renderer!=="string"||(!builtinIds.has(s.renderer)&&!registry.has(s.renderer)))fail("unknown renderer");
    s.emoji=str(s.emoji,12);s.symbol=str(s.symbol,12);
    s.sticker=str(s.sticker,32);s.asset=str(s.asset,32);
    if(s.renderer==="vxl"){
      if(s.asset!=="zep")fail("unknown VXL asset");
      if(s.sticker||s.emoji||s.emotion!=="neutral")fail("VXL uses its own palette; screen/face options unsupported");
    }else if(s.renderer==="hybrid"){
      if(s.asset!=="zep")fail("unknown VXL attachment asset");
      s.attachment=normalizeAttachment(s.attachment);
    }else if(s.asset)fail("asset requires vxl or hybrid renderer");
    if(s.renderer!=="hybrid"&&s.attachment!==null)fail("attachment requires hybrid renderer");
    if(s.sticker&&!own(assets,s.sticker))fail("unknown sticker");
    if(s.emoji&&s.sticker)fail("choose emoji or sticker");
    if(s.renderer==="emoji"&&(!s.emoji||s.sticker))fail("emoji required");
    if(s.renderer==="sticker"&&(!s.sticker||s.emoji))fail("sticker required");
    if(s.renderer!=="emoji"&&s.renderer!=="sticker"&&["tinyengi","jensenwtf"].includes(s.sticker))fail("animated WebP is supported only as a direct sticker in P0");
    for(const k of ["spin","symbolLoop"])if(typeof s[k]!=="boolean")fail("boolean required");
    num(s.rotationSpeed,-180,180);num(s.floatSpeed,0,2);num(s.floatAmplitude,0,18);num(s.yaw,-360,360);num(s.pitch,5,85);
    if(!["neutral","angry"].includes(s.emotion))fail("unknown emotion");
    s.layout=normalizeLayout(s.layout,s);
    s.symbolMotion=normalizeSymbolMotion(s.symbolMotion);
    return s;
  }
  const crt={id:"crt",kind:"voxel",boxes:[
    [-2,-1,0,5,3,1,"#d3cbba"],[-1,-1,1,3,2,1,"#b8b19e"],
    [-3,-2,2,7,4,5,"#b8b19e"],[-3,2,2,7,1,5,"#d3cbba"],
    [-2,2,3,5,1,3,"#192b27"]
  ],screen:[-2,3,3,5,3]};
  function voxelMap(boxes){
    let total=0;
    const voxels=new Map();
    for(const b of boxes){
      const [x,y,z,w,d,h,c]=b;
      total+=w*d*h;if(total>2048)fail("voxel budget");
      for(let i=x;i<x+w;i++)for(let j=y;j<y+d;j++)for(let k=z;k<z+h;k++)voxels.set([i,j,k].join(","),{p:[i,j,k],c});
    }
    return voxels;
  }
  function normalizeRenderer(raw){
    fields(raw,["id","kind","boxes","screen"]);
    if(typeof raw.id!=="string"||!customId.test(raw.id))fail("versioned custom ID required");
    if(raw.kind!=="voxel"||!Array.isArray(raw.boxes)||raw.boxes.length<1||raw.boxes.length>24)fail("invalid voxel profile");
    const boxes=raw.boxes.map(b=>{
      if(!Array.isArray(b)||b.length!==7)fail("invalid box");
      const q=b.slice(0,3).map(x=>integer(x,-16,16));
      const dims=b.slice(3,6).map(x=>integer(x,1,16));
      if(q.some((x,i)=>x+dims[i]>17))fail("box outside model bounds");
      return [...q,...dims,color(b[6])];
    });
    const voxels=voxelMap(boxes),out={id:raw.id,kind:"voxel",boxes};
    if(own(raw,"screen")){
      if(!Array.isArray(raw.screen)||raw.screen.length!==5)fail("invalid screen");
      const [x,y,z,w,h]=raw.screen.map((v,i)=>integer(v,i<3?-16:1,i<3?17:16));
      for(let i=x;i<x+w;i++)for(let k=z;k<z+h;k++)if(!voxels.has([i,y-1,k].join(","))||voxels.has([i,y,k].join(",")))fail("screen must lie on exposed +Y surface");
      out.screen=[x,y,z,w,h];
    }
    return out;
  }
  function mesh(profile){
    const voxels=voxelMap(profile.boxes),faces=[];
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    for(const {p,c} of voxels.values()){
      for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i]+1)}
      for(let a=0;a<3;a++)for(const d of [-1,1]){
        const n=p.slice();n[a]+=d;if(voxels.has(n.join(",")))continue;
        // The screen is drawn as one separate plane; omit its underlying tiles.
        const s=profile.screen;if(s&&a===1&&d===1&&p[1]+1===s[1]&&p[0]>=s[0]&&p[0]<s[0]+s[3]&&p[2]>=s[2]&&p[2]<s[2]+s[4])continue;
        const u=(a+1)%3,w=(a+2)%3;
        const points=[[0,0],[1,0],[1,1],[0,1]].map(([i,j])=>{const q=p.slice();q[a]+=d===1?1:0;q[u]+=i;q[w]+=j;return q});
        const center=points[0].map((x,i)=>(x+points[2][i])/2);
        faces.push({a,d,c,points,center});
      }
    }
    const center=lo.map((x,i)=>(x+hi[i])/2),radius=Math.hypot(...lo.map((x,i)=>(hi[i]-x)/2));
    return {faces,center,radius,screen:profile.screen||null};
  }
  function transaction(cmd,registry){
    const next=new Map(registry);
    let registered=null;
    if(own(cmd,"register")){
      registered=normalizeRenderer(cmd.register);
      const existing=next.get(registered.id);
      if(existing&&JSON.stringify(existing)!==JSON.stringify(registered))fail("immutable renderer ID; increment version");
      if(!existing&&next.size>=32)fail("registry quota");
      next.set(registered.id,registered);
    }
    const state=own(cmd,"show")?normalizeShow(cmd.show,next):null;
    return {registered,state};
  }
  return {assets,defaultState,crt,parseTrailer,normalizeShow,normalizeRenderer,transaction,mesh,attachmentPose,symbolPose};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = TAGPCore;
