(()=>{"use strict";
const $=id=>document.getElementById(id),community=$("communityView");
if(!community)return;
function openCommunity(){
 document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="communityView"));
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.remove("active"));
 window.scrollTo({top:0,behavior:"instant"});
 if(window.taskoraCloud?.getUser?.())activateChat();
 else{$("communityGate").hidden=false;$("communityChat").hidden=true;}
}
function showError(message){const box=$("communityMessages");box.innerHTML="";const p=document.createElement("p");p.className="muted";p.textContent=message;box.append(p);}
function activateChat(){
 $("communityGate").hidden=true;$("communityChat").hidden=false;
 if(window.__taskoraCommunityUnsub)return;
 if(!window.taskoraCloud?.watchCommunity)return;
 try{window.__taskoraCommunityUnsub=window.taskoraCloud.watchCommunity(messages=>{
  const box=$("communityMessages");box.innerHTML="";
  if(!messages.length){showError("Abhi koi message nahi hai. Pehla message bhejo! 👋");return;}
  messages.forEach(m=>{const item=document.createElement("article");item.className="community-message";const who=document.createElement("strong");who.textContent=m.displayName||"Student";const body=document.createElement("p");body.textContent=m.text||"";const time=document.createElement("small");time.textContent=m.createdAt?.toDate?m.createdAt.toDate().toLocaleString():"";item.append(who,body,time);box.append(item);});box.scrollTop=box.scrollHeight;
 });}catch(e){showError(e.message||"Community load nahi hua.");}
}
$("communityHomeBtn")?.addEventListener("click",openCommunity);
$("communityLogin")?.addEventListener("click",()=>window.dispatchEvent(new Event("taskora-open-login")));
document.querySelector("[data-community-back]")?.addEventListener("click",()=>document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="dashboardView")));
$("communityForm")?.addEventListener("submit",async e=>{e.preventDefault();const field=$("communityText"),button=$("communityForm").querySelector("button"),message=field.value.trim();if(!message)return;button.disabled=true;try{await window.taskoraCloud.sendCommunity(message);field.value="";}catch(err){showError(err.message||"Message send nahi hua. Dobara try karo.");}finally{button.disabled=false;}});
window.addEventListener("taskora-auth-state",e=>{if(e.detail?.signedIn){if(community.classList.contains("active"))activateChat();}else{if(window.__taskoraCommunityUnsub){window.__taskoraCommunityUnsub();window.__taskoraCommunityUnsub=null;}$("communityGate").hidden=false;$("communityChat").hidden=true;}});
})();