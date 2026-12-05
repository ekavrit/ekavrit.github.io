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
function status(message,error=false){
 const el=$("communityStatus");if(!el)return;
 el.textContent=message||"";el.classList.toggle("is-error",!!error);el.hidden=!message;
}
function confirmDelete(){
 return new Promise(resolve=>{
  let dialog=$("communityDeleteConfirm");
  if(dialog)dialog.remove();
  dialog=document.createElement("div");dialog.id="communityDeleteConfirm";dialog.className="community-confirm-backdrop";
  const card=document.createElement("section");card.className="community-confirm-card";card.setAttribute("role","dialog");card.setAttribute("aria-modal","true");card.setAttribute("aria-labelledby","communityConfirmTitle");
  const title=document.createElement("h3");title.id="communityConfirmTitle";title.textContent="Delete this message?";
  const note=document.createElement("p");note.textContent="This message will be removed for everyone.";
  const actions=document.createElement("div");actions.className="community-confirm-actions";
  const cancel=document.createElement("button");cancel.type="button";cancel.className="community-confirm-cancel";cancel.textContent="Cancel";
  const yes=document.createElement("button");yes.type="button";yes.className="community-confirm-yes";yes.textContent="Yes, delete";
  actions.append(cancel,yes);card.append(title,note,actions);dialog.append(card);document.body.append(dialog);
  const finish=value=>{dialog.remove();resolve(value)};
  cancel.onclick=()=>{selectedMessageId=null;finish(false)};
  yes.onclick=async()=>{if(deleting||!selectedMessageId)return;deleting=true;yes.disabled=true;yes.textContent="Deleting…";try{const id=selectedMessageId;await window.taskoraCloud.deleteCommunity(id);renderedMessages=renderedMessages.filter(m=>m.id!==id);renderMessages();selectedMessageId=null;finish(true);status("Message deleted.");}catch(error){console.error("Taskora community delete:",error);status(error?.code==="permission-denied"?"You can delete only your own message. Check Firestore delete rules.":error?.message||"Message could not be deleted. Please try again.",true);yes.disabled=false;yes.textContent="Yes, delete";}finally{deleting=false;}};
  dialog.addEventListener("click",e=>{if(e.target===dialog){selectedMessageId=null;finish(false)}});
  dialog.addEventListener("keydown",e=>{if(e.key==="Escape"){selectedMessageId=null;finish(false)}});
  yes.focus();
 });
}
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
function activateChat(){
 $("communityGate").hidden=true;$("communityChat").hidden=false;
 if(window.__taskoraCommunityUnsub)return;
;