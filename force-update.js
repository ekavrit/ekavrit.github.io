(()=>{"use strict";
const CURRENT_VERSION="1.5.0";
const CONFIG_URL="https://raw.githubusercontent.com/himanshukd1236/taskora/main/latest-version.json";
const CACHE_KEY="novexa_minimum_required_version";
function versionParts(value){return String(value||"0").split(".").map(x=>parseInt(x,10)||0)}
function isOlder(current,minimum){const a=versionParts(current),b=versionParts(minimum);for(let i=0;i<Math.max(a.length,b.length);i++){if((a[i]||0)<(b[i]||0))return true;if((a[i]||0)>(b[i]||0))return false}return false}
function showUpdate(config){
 if(document.getElementById("taskoraForceUpdate"))return;
 document.documentElement.style.overflow="hidden";
 const overlay=document.createElement("div");overlay.id="taskoraForceUpdate";overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");
 overlay.style.cssText="position:fixed;inset:0;z-index:2147483647;background:rgba(12,16,35,.96);display:flex;align-items:center;justify-content:center;padding:24px;font-family:Manrope,system-ui,sans-serif;color:#fff;text-align:center";
 const card=document.createElement("div");card.style.cssText="width:min(100%,390px);padding:30px 22px;border-radius:24px;background:#202744;box-shadow:0 20px 70px #0008";
 const title=document.createElement("h1");title.textContent="Install Latest Version";title.style.cssText="font-size:25px;margin:0 0 12px";
 const message=document.createElement("p");message.textContent="A new version of Novexa is available. Please install the latest version to continue using the app.";message.style.cssText="line-height:1.6;color:#e1e5f5;margin:0 0 24px";
 const link=document.createElement("a");link.href=String(config.telegramUrl||"https://t.me/himueditzkd");link.target="_blank";link.rel="noopener noreferrer";link.textContent="Download latest version of Novexa";link.style.cssText="display:block;padding:15px 18px;border-radius:14px;background:#7c8cff;color:#10162f;font-weight:800;text-decoration:none";
 const note=document.createElement("small");note.textContent="After installing the update, open Novexa again.";note.style.cssText="display:block;margin-top:18px;color:#b9c1dd";
 card.append(title,message,link,note);overlay.append(card);document.body.append(overlay);
}
function enforce(config){if(config&&/^\\d+\\.\\d+\\.\\d+$/.test(String(config.minimumVersion||""))&&isOlder(CURRENT_VERSION,config.minimumVersion))showUpdate(config)}
async function check(){
 let cached=null;try{cached=localStorage.getItem(CACHE_KEY)}catch{}
 if(cached)enforce({minimumVersion:cached});
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  const response=await fetch(CONFIG_URL+"?v="+Date.now(),{cache:"no-store",signal:controller.signal});
  clearTimeout(timer);if(!response.ok)throw Error("Version service unavailable");
  const config=await response.json();
  if(!config||!/^\\d+\\.\\d+\\.\\d+$/.test(String(config.minimumVersion||"")))throw Error("Invalid version configuration");
  try{localStorage.setItem(CACHE_KEY,config.minimumVersion)}catch{}
  enforce(config);
 }catch(error){console.info("Novexa version check used cached policy when available.",error)}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",check,{once:true});else check();
})();