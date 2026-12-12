"use strict";
// Fixed repository asset catalog: remote files are data, never executable code.
const ASSETS=Object.freeze({
  zep:{path:"vxl/zep.vxl",bytes:177637,sha256:"29d1b0812553fb09889f41481b8315c65740b09b11d6c799e03562f6a91de1ba"}
});
const BASE="https://raw.githubusercontent.com/STanJK/ChatGPTStickers/";
const cache=new Map();
async function checkedFetch(url,entry,remote){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
    const res=await fetch(url,{signal:controller.signal,credentials:"omit",redirect:"error",cache:remote?"no-cache":"default"});
    if(!res.ok)throw Error("HTTP "+res.status);
    const length=res.headers.get("content-length");
    if(length!==null&&Number(length)>entry.bytes)throw Error("Asset exceeds size");
    if(!res.body)throw Error("No asset body");
    const reader=res.body.getReader(),bytes=new Uint8Array(entry.bytes);let count=0;
    try{while(true){const {value,done}=await reader.read();if(done)break;if(count+value.length>bytes.length)throw Error("Asset exceeds size");bytes.set(value,count);count+=value.length}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
    if(count!==entry.bytes)throw Error("Asset size mismatch");
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
    if(digest!==entry.sha256)throw Error("Asset SHA-256 mismatch");
    let raw="";for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return {ok:true,base64:btoa(raw),bytes:count,source:remote?"github":"local"};
  }finally{clearTimeout(timer)}
}
async function load(id){
  if(!Object.prototype.hasOwnProperty.call(ASSETS,id))throw Error("Unknown VXL asset");
  if(!cache.has(id)){
    const entry=ASSETS[id];
    const p=(async()=>{
      const sources=[["local",chrome.runtime.getURL(entry.path)],["github",BASE+"refs/heads/feat/tagp-avatar-p0/"+entry.path],["github",BASE+"refs/heads/main/"+entry.path]];
      const errors=[];
      for(const [type,url] of sources){try{return await checkedFetch(url,entry,type==="github")}catch(e){errors.push(type+": "+e.message)}}
      throw Error(errors.join("; "));
    })();
    cache.set(id,p);p.catch(()=>{if(cache.get(id)===p)cache.delete(id)});
  }
  return cache.get(id);
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(msg?.type!=="tagp.vxl.load")return;
  let host="";try{host=new URL(sender.url||"").origin}catch{}
  if(sender.id!==chrome.runtime.id||sender.frameId!==0||!["https://chatgpt.com","https://chat.openai.com"].includes(host)){reply({ok:false,error:"Unauthorized VXL request"});return}
  if(typeof msg.asset!=="string"||msg.asset.length>32){reply({ok:false,error:"Invalid VXL ID"});return}
  load(msg.asset).then(reply,e=>reply({ok:false,error:String(e.message).slice(0,240)}));return true;
});
