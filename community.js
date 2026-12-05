(()=>{"use strict";
const $=id=>document.getElementById(id),community=$("communityView");
if(!community)return;
let sending=false,selectedMessageId=null,deleting=false,renderedMessages=[];
function openCommunity(){
 document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="communityView"));
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.remove("active"));
 window.scrollTo({top:0,behavior:"instant"});
 if(window.taskoraCloud?.getUser?.())activateChat();
 else{$("communityGate").hidden=false;$("communityChat").hidden=true;}
}
function status(message,error=false){const el=$("communityStatus");if(!el)return;el.textContent=message||"";el.classList.toggle("is-error",!!error);el.hidden=!message;}
function renderMessages(){
 const box=$("communityMessages");if(!box)return;box.replaceChildren();
 const user=window.taskoraCloud?.getUser?.();
 if(!renderedMessages.length){const empty=document.createElement("p");empty.className="community-empty";empty.textContent="Abhi koi message nahi hai. Pehla message bhejo! 👋";box.append(empty);return;}
 renderedMessages.slice(-100).forEach(m=>{
  const item=document.createElement("article");item.className="community-message";
  const head=document.createElement("div");head.className="community-message-head";
  const who=document.createElement("strong");who.className="community-username";who.textContent=String(m.displayName||"Student").slice(0,40);head.append(who);
  if(user?.uid&&m.uid===user.uid&&m.id){
   const del=document.createElement("button");del.type="button";del.className="community-delete-btn";del.setAttribute("aria-label","Delete your message");del.title="Delete message";del.textContent="🗑";
   del.onclick=async()=>{if(deleting)return;selectedMessageId=m.id;await confirmDelete();};head.append(del);
  }
  const body=document.createElement("p");body.className="community-message-text";body.textContent=m.text||"";item.append(head,body);box.append(item);
 });
 box.scrollTop=box.scrollHeight;
}
function confirmDelete(){
 return new Promise(resolve=>{
  const dialog=document.createElement("div");dialog.id="communityDeleteConfirm";dialog.className="community-confirm-backdrop";
  const card=document.createElement("section");card.className="community-confirm-card";card.setAttribute("role","dialog");card.setAttribute("aria-modal","true");card.setAttribute("aria-labelledby","communityConfirmTitle");
  const title=document.createElement("h3");title.id="communityConfirmTitle";title.textContent="Delete this message?";
  const note=document.createElement("p");note.textContent="This message will be removed for everyone.";
  const actions=document.createElement("div");actions.className="community-confirm-actions";
  const cancel=document.createElement("button");cancel.type="button";cancel.className="community-confirm-cancel";cancel.textContent="Cancel";
  const yes=document.createElement("button");yes.type="button";yes.className="community-confirm-yes";yes.textContent="Yes, delete";
  actions.append(cancel,yes);card.append(title,note,actions);dialog.append(card);document.body.append(dialog);
  let finished=false;const finish=value=>{if(finished)return;finished=true;dialog.remove();resolve(value)};
  cancel.onclick=()=>{selectedMessageId=null;finish(false)};
  yes.onclick=async()=>{if(deleting||!selectedMessageId)return;deleting=true;yes.disabled=true;yes.textContent="Deleting…";try{
    const id=selectedMessageId;await window.taskoraCloud.deleteCommunity(id);
    renderedMessages=renderedMessages.filter(m=>m.id!==id);renderMessages();selectedMessageId=null;finish(true);status("Message deleted.");
   }catch(error){console.error("Taskora community delete:",error);const detail=error?.code==="permission-denied"?"Firebase permission denied. Firestore delete rules may not be published, or this message belongs to another account.":error?.code==="unavailable"?"Internet connection unavailable. Please try again.":(error?.message||"Unknown error while deleting.");let inline=card.querySelector(".community-delete-error");if(!inline){inline=document.createElement("p");inline.className="community-delete-error";inline.setAttribute("role","alert");card.insertBefore(inline,actions);}inline.textContent="Delete failed: "+detail;yes.disabled=false;yes.textContent="Try again";status("Delete failed. See the message in the confirmation box.",true);}
   finally{deleting=false;}
  };
  dialog.addEventListener("click",e=>{if(e.target===dialog&&!deleting){selectedMessageId=null;finish(false)}});
  dialog.addEventListener("keydown",e=>{if(e.key==="Escape"&&!deleting){selectedMessageId=null;finish(false)}});
  yes.focus();
 });
}
function activateChat(){
 $("communityGate").hidden=true;$("communityChat").hidden=false;
 if(window.__taskoraCommunityUnsub)return;
 if(!window.taskoraCloud?.watchCommunity){status("Chat abhi connect nahi hua. App reload karke try karo.",true);return;}
 try{
  window.__taskoraCommunityUnsub=window.taskoraCloud.watchCommunity(messages=>{
   renderedMessages=(Array.isArray(messages)?messages:[]).slice(-100);
   renderMessages();status("");
  },error=>status(error?.message||"Messages load nahi ho paaye.",true));
 }catch(e){status(e.message||"Community load nahi hua.",true);}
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
 else{if(window.__taskoraCommunityUnsub){window.__taskoraCommunityUnsub();window.__taskoraCommunityUnsub=null;}renderedMessages=[];selectedMessageId=null;$("communityGate").hidden=false;$("communityChat").hidden=true;}
});
})();