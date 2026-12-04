(()=>{"use strict";
const $=id=>document.getElementById(id),community=$("communityView");
if(!community)return;
let sending=false;
function openCommunity(){
 document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="communityView"));
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.remove("active"));
 window.scrollTo({top:0,behavior:"instant"});
 if(window.taskoraCloud?.getUser?.())activateChat();
 else{$("communityGate").hidden=false;$("communityChat").hidden=true;}
}
function status(message,error=false){
 const el=$("communityStatus");if(!el)return;
 el.textContent=message||"";el.classList.toggle("is-error",!!error);el.hidden=!message;
}
function activateChat(){
 $("communityGate").hidden=true;$("communityChat").hidden=false;
 if(window.__taskoraCommunityUnsub)return;
 if(!window.taskoraCloud?.watchCommunity){status("Chat abhi connect nahi hua. App reload karke try karo.",true);return;}
 try{window.__taskoraCommunityUnsub=window.taskoraCloud.watchCommunity(messages=>{
  const box=$("communityMessages");box.replaceChildren();
  const latest=(Array.isArray(messages)?messages:[]).slice(-100);
  if(!latest.length){const empty=document.createElement("p");empty.className="community-empty";empty.textContent="Abhi koi message nahi hai. Pehla message bhejo! 👋";box.append(empty);return;}
  latest.forEach(m=>{
   const item=document.createElement("article");item.className="community-message";
   const who=document.createElement("strong");who.className="community-username";who.textContent=String(m.displayName||"Student").slice(0,40);
   const body=document.createElement("p");body.className="community-message-text";body.textContent=m.text||"";
   item.append(who,body);box.append(item);
  });
  box.scrollTop=box.scrollHeight;
  status("");
 },error=>status(error?.message||"Messages load nahi ho paaye.",true));}catch(e){status(e.message||"Community load nahi hua.",true);}
}
$("communityHomeBtn")?.addEventListener("click",openCommunity);
$("communityLogin")?.addEventListener("click",()=>window.dispatchEvent(new Event("taskora-open-login")));
document.querySelector("[data-community-back]")?.addEventListener("click",()=>document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="dashboardView")));
$("communityForm")?.addEventListener("submit",async e=>{
 e.preventDefault();if(sending)return;
 const field=$("communityText"),button=$("communityForm").querySelector("button"),message=field.value.trim();
 if(!message)return;
 if(!window.taskoraCloud?.getUser?.()){status("Message bhejne ke liye login karo.",true);return;}
 sending=true;button.disabled=true;button.textContent="Sending…";status("");
 try{await window.taskoraCloud.sendCommunity(message);field.value="";status("Message sent ✓");}
 catch(err){console.error("Taskora community send:",err);status(err.code==="permission-denied"?"Firebase permission denied. Firestore rules publish karne honge.":(err.message||"Message send nahi hua. Dobara try karo."),true);}
 finally{sending=false;button.disabled=false;button.textContent="Send";}
});
window.addEventListener("taskora-auth-state",e=>{
 if(e.detail?.signedIn){if(community.classList.contains("active"))activateChat();}
 else{if(window.__taskoraCommunityUnsub){window.__taskoraCommunityUnsub();window.__taskoraCommunityUnsub=null;}$("communityGate").hidden=false;$("communityChat").hidden=true;}
});
})();