/* Local VXL decoder and WebGL2 backend. Only asset data is fetched remotely. */
const TAGPVXL=(function buildVXL(){
  "use strict";
  const requireThat=(ok,msg)=>{if(!ok)throw Error(msg)};
  function decode(bytes){
    const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
    requireThat(b.length>=922&&b.length<=2*1024*1024,"VXL size limit");
    const v=new DataView(b.buffer,b.byteOffset,b.byteLength),u32=o=>v.getUint32(o,true),i32=o=>v.getInt32(o,true),f32=o=>v.getFloat32(o,true);
    const str=(o,n)=>String.fromCharCode(...b.subarray(o,o+n)).split("\0")[0];
    requireThat(str(0,16)==="Voxel Animation","Bad VXL magic");
    const limbs=u32(20),tails=u32(24),size=u32(28),body=802+limbs*28,tail=body+size;
    requireThat(u32(16)===1&&limbs>0&&limbs<=8&&tails===limbs&&tail+92*tails===b.length,"Unsupported VXL layout");
    const palette=b.slice(34,802),sections=[];let total=0,columns=0,gridCells=0;
    for(let li=0;li<limbs;li++){
      const t=tail+92*li,sx=b[t+88],sy=b[t+89],sz=b[t+90],normalType=b[t+91],n=sx*sy;
      gridCells+=n*sz;
      requireThat(sx&&sy&&sz&&gridCells<=4000000,"VXL grid budget");
      const a=u32(t),e=u32(t+4),d=u32(t+8);
      requireThat(a+4*n<=size&&e+4*n<=size&&d<size,"Invalid span offsets");
      const lo=[f32(t+64),f32(t+68),f32(t+72)],hi=[f32(t+76),f32(t+80),f32(t+84)],mat=Array.from({length:12},(_,i)=>f32(t+16+4*i));
      requireThat(lo.concat(hi,mat).every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6)&&lo.every((x,i)=>hi[i]>x),"Invalid bounds/transform");
      const grid=new Int16Array(n*sz);grid.fill(-1);const voxels=[];
      for(let col=0;col<n;col++){
        const start=i32(body+a+4*col),end=i32(body+e+4*col);
        if(start===-1){requireThat(end===-1,"Invalid empty column");continue}
        requireThat(start>=0&&end>=start&&d+end<size,"Invalid span range");columns++;
        let pos=body+d+start,limit=body+d+end+1,z=0;
        const x=col%sx,y=Math.floor(col/sx);
        while(pos<limit){
          requireThat(pos+3<=limit,"Truncated span");z+=b[pos++];const count=b[pos++];
          requireThat(z+count<=sz&&pos+2*count+1<=limit,"Span overflow");
          for(let j=0;j<count;j++){
            const color=b[pos++],normal=b[pos++];grid[x+sx*(y+sy*z)]=color;voxels.push({x,y,z,color,normal});z++;
            requireThat(++total<=100000,"VXL voxel budget");
          }
          requireThat(b[pos++]===count,"Span count mismatch");
        }
        requireThat(z===sz,"Column height mismatch");
      }
      sections.push({name:str(802+28*li,16),sx,sy,sz,normalType,lo,hi,mat,grid,voxels});
    }
    return {sections,palette,total,columns,bytes:b.length};
  }
  function makeMesh(model){
    const pos=[],rgb=[],nrm=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let faces=0;
    for(const s of model.sections){
      const dim=[s.sx,s.sy,s.sz],step=dim.map((n,i)=>(s.hi[i]-s.lo[i])/n);
      const get=p=>p.some((x,i)=>x<0||x>=dim[i])?-1:s.grid[p[0]+s.sx*(p[1]+s.sy*p[2])];
      const point=q=>{const p=q.map((x,i)=>s.lo[i]+x*step[i]);return [0,1,2].map(i=>s.mat[4*i]*p[0]+s.mat[4*i+1]*p[1]+s.mat[4*i+2]*p[2]+s.mat[4*i+3])};
      for(const o of s.voxels){const p=[o.x,o.y,o.z];for(let a=0;a<3;a++)for(const d of [-1,1]){
        const n=p.slice();n[a]+=d;if(get(n)>=0)continue;
        requireThat(++faces<=200000,"VXL mesh budget");
        const u=(a+1)%3,w=(a+2)%3;
        const pts=[[0,0],[1,0],[1,1],[0,1]].map(([i,j])=>{const q=p.slice();q[a]+=d>0?1:0;q[u]+=i;q[w]+=j;return point(q)});
        const normal=[0,1,2].map(i=>s.mat[i*4+a]*d),len=Math.hypot(...normal)||1;
        const nn=normal.map(x=>x/len),color=model.palette.subarray(o.color*3,o.color*3+3);
        for(const q of pts)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],q[i]);hi[i]=Math.max(hi[i],q[i])}
        for(const i of [0,1,2,0,2,3]){pos.push(...pts[i]);rgb.push(...color);nrm.push(...nn)}
      }}
    }
    requireThat(faces>0,"Empty VXL mesh");
    const center=lo.map((x,i)=>(x+hi[i])/2),radius=Math.hypot(...lo.map((x,i)=>(hi[i]-x)/2));
    requireThat(Number.isFinite(radius)&&radius>0,"Degenerate VXL mesh");
    for(let i=0;i<pos.length;i++)pos[i]=(pos[i]-center[i%3])/radius;
    return {positions:new Float32Array(pos),colors:new Uint8Array(rgb),normals:new Float32Array(nrm),faces,voxels:model.total,columns:model.columns};
  }
  function createBackend(canvas){
    const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true,depth:true});
    requireThat(gl,"WebGL2 unavailable");
    let program=null,vao=null,buffers=[],count=0,current=null,uniforms=null,lost=false;
    function shader(type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(sh);gl.deleteShader(sh);throw Error(msg)}return sh}
    function boot(){
      const vs=shader(gl.VERTEX_SHADER,`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 rgb;
layout(location=2) in vec3 nrm;
uniform vec3 ux,uy,uz;
uniform vec2 scale;
uniform float bob;
out vec3 color;
void main(){
  gl_Position=vec4(dot(pos,ux)*scale.x,dot(pos,uy)*scale.y+bob,-dot(pos,uz)*0.9,1.0);
  float l=0.70+0.30*max(0.0,dot(normalize(nrm),normalize(vec3(0.3,0.5,1.0))));
  color=rgb*l;
}`);
      const fs=shader(gl.FRAGMENT_SHADER,`#version 300 es
precision mediump float;
in vec3 color;
out vec4 outColor;
void main(){outColor=vec4(color,1.0);}`);
      program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
      requireThat(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program)||"VXL shader link failed");
      uniforms=Object.fromEntries(["ux","uy","uz","scale","bob"].map(k=>[k,gl.getUniformLocation(program,k)]));
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
    }
    function upload(mesh){
      if(vao)gl.deleteVertexArray(vao);for(const b of buffers)gl.deleteBuffer(b);buffers=[];
      vao=gl.createVertexArray();gl.bindVertexArray(vao);
      for(const [index,array,type,normalized] of [[0,mesh.positions,gl.FLOAT,false],[1,mesh.colors,gl.UNSIGNED_BYTE,true],[2,mesh.normals,gl.FLOAT,false]]){
        const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,array,gl.STATIC_DRAW);gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,3,type,normalized,0,0);
      }
      count=mesh.positions.length/3;gl.bindVertexArray(null);current=mesh;
    }
    function draw(mesh,yaw,pitch,bobPx,size,dpr=1){
      if(lost)return false;
      const pixels=Math.max(1,Math.round(size*Math.min(dpr,2)));
      if(canvas.width!==pixels||canvas.height!==pixels){canvas.width=pixels;canvas.height=pixels}
      gl.viewport(0,0,pixels,pixels);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      if(current!==mesh)upload(mesh);
      const a=yaw*Math.PI/180,e=pitch*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),ce=Math.cos(e),se=Math.sin(e);
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.uniform3f(uniforms.ux,ca,-sa,0);gl.uniform3f(uniforms.uy,-sa*se,-ca*se,ce);gl.uniform3f(uniforms.uz,sa*ce,ca*ce,se);
      gl.uniform2f(uniforms.scale,.79,.79);gl.uniform1f(uniforms.bob,-2*bobPx/size-.08);
      gl.drawArrays(gl.TRIANGLES,0,count);gl.bindVertexArray(null);return true;
    }
    function onLost(e){e.preventDefault();lost=true;current=null;vao=null;buffers=[]}
    function onRestore(){try{boot();lost=false}catch{lost=true}}
    boot();canvas.addEventListener("webglcontextlost",onLost);canvas.addEventListener("webglcontextrestored",onRestore);
    function dispose(){canvas.removeEventListener("webglcontextlost",onLost);canvas.removeEventListener("webglcontextrestored",onRestore);if(!lost){if(vao)gl.deleteVertexArray(vao);for(const b of buffers)gl.deleteBuffer(b);if(program)gl.deleteProgram(program)}}
    return {draw,dispose};
  }
  return {decode,makeMesh,createBackend};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=TAGPVXL;
