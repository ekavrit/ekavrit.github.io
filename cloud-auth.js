import{initializeApp}from"https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import{initializeAppCheck,ReCaptchaEnterpriseProvider,CustomProvider}from"https://www.gstatic.com/firebasejs/13.5.1/firebase-app-check.js";
import{getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signInAnonymously,GoogleAuthProvider,signInWithPopup,signInWithCredential,sendPasswordResetEmail,signOut,updateProfile}from"https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import{getFirestore,doc,getDoc,setDoc,updateDoc,writeBatch,FieldPath,serverTimestamp,collection,addDoc,query,orderBy,limit,startAfter,onSnapshot,deleteDoc,getDocs,runTransaction,arrayUnion,arrayRemove,deleteField}from"https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import{firebaseConfig,isFirebaseConfigured}from"./firebase-config.js";
const $=id=>document.getElementById(id),key="taskora-v1",shell=document.querySelector(".app-shell");
const gate=document.createElement("section");gate.id="authGate";gate.className="auth-gate ek-watcher-login";gate.hidden=true;
gate.innerHTML='<div class="ek-ambient" aria-hidden="true"><div class="ek-orb ek-orb-1"></div><div class="ek-orb ek-orb-2"></div><svg class="ek-bg-rings" viewBox="0 0 600 600" fill="none"><circle cx="300" cy="300" r="245" stroke="#34D399" stroke-width="1" stroke-dasharray="10 12"/><circle cx="300" cy="300" r="185" stroke="#6EE7B7" stroke-width="0.9" stroke-dasharray="6 14"/><circle cx="300" cy="300" r="125" stroke="#10B981" stroke-width="0.8"/></svg></div><div class="auth-card"><div class="auth-brand"><span class="brand-mark">E</span><div><strong>EKAVRIT</strong><small>Everything. In One Flow.</small></div></div><div class="ek-mascot-wrap"><div class="ek-mascot-stage" id="ekMascotStage" role="button" tabindex="0" aria-label="Tap Anu AI mascot to blink"><svg class="ek-orbit-svg" viewBox="0 0 120 120" fill="none" aria-hidden="true"><g class="ek-orbit-outer"><circle cx="60" cy="60" r="56" stroke="rgba(110,231,183,0.3)" stroke-width="1" stroke-dasharray="7 6"/><circle class="ek-orbit-node" cx="60" cy="4" r="2.6" fill="#6EE7B7"/></g><g class="ek-orbit-inner"><circle cx="60" cy="60" r="46" stroke="rgba(52,211,153,0.45)" stroke-width="1.15" stroke-dasharray="18 14"/><circle class="ek-orbit-node" cx="106" cy="60" r="2.1" fill="#34D399"/></g></svg><div class="ek-mascot-core" id="ekMascotCore"><div class="ek-visor"><div class="ek-eye-socket ek-eye-left"><div class="ek-eye-ball" id="ekEyeLeft"></div><div class="ek-eyelid ek-eyelid-top"></div><div class="ek-eyelid ek-eyelid-bottom"></div><div class="ek-happy-arc"><svg width="14" height="9" viewBox="0 0 16 10" fill="none"><path d="M2 8C4.5 2 11.5 2 14 8" stroke="#6EE7B7" stroke-width="2.6" stroke-linecap="round"/></svg></div></div><div class="ek-eye-socket ek-eye-right"><div class="ek-eye-ball" id="ekEyeRight"></div><div class="ek-eyelid ek-eyelid-top"></div><div class="ek-eyelid ek-eyelid-bottom"></div><div class="ek-happy-arc"><svg width="14" height="9" viewBox="0 0 16 10" fill="none"><path d="M2 8C4.5 2 11.5 2 14 8" stroke="#6EE7B7" stroke-width="2.6" stroke-linecap="round"/></svg></div></div></div></div></div><div class="ek-mascot-status" id="ekMascotStatus"><span class="ek-status-dot" aria-hidden="true"></span><span id="ekMascotStatusText">Anu AI • Ready</span></div></div><h1 id="authTitle">Welcome back!</h1><p class="muted auth-subtitle" id="authSubtitle">Login with your email or Google account.</p><form id="authForm" class="auth-form"><div class="ek-field" id="nameWrap" hidden><label for="authName">Your name</label><input id="authName" type="text" autocomplete="name" placeholder="Your name"></div><div class="ek-field"><label for="authEmail">Gmail / Email address</label><input id="authEmail" type="email" inputmode="email" autocomplete="email" required placeholder="you@gmail.com"></div><div class="ek-field"><label for="authPassword">Password</label><div class="ek-pwd-wrap"><input id="authPassword" type="password" autocomplete="current-password" minlength="6" required placeholder="At least 6 characters"><button type="button" class="ek-pwd-toggle" id="ekPwdToggle" aria-label="Show password" aria-pressed="false"></button></div></div><button class="primary-btn auth-submit" id="authSubmit" type="submit">Login with email</button></form><p class="auth-error" id="authError" role="alert"></p><div class="ek-links"><button class="auth-link" id="forgotPassword" type="button">Forgot password?</button><div class="auth-switch" id="authSwitch">New to EKAVRIT? <button id="switchMode" type="button">Create account</button></div></div><div class="ek-or-divider">OR</div><button class="google-btn" id="googleLogin" type="button"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/><path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"/><path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg> Continue with Google</button><button class="guest-btn" id="guestLogin" type="button" aria-busy="false"><svg class="ek-guest-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg><span class="ek-guest-spinner" aria-hidden="true"></span><span class="ek-guest-label">Continue as Guest</span></button><p class="auth-footnote">Your tasks and study plans sync securely to your account.</p></div>';
document.body.append(gate);let loginRequested=false;const authLoader=()=>document.getElementById("ekAuthLoader");function hideAuthLoader(){const el=authLoader();if(el){el.hidden=true;el.classList.remove("is-error")}}function showAuthLoaderError(message){const el=authLoader();if(!el)return;el.hidden=false;el.classList.add("is-error");const st=document.getElementById("ekAuthLoaderStatus"),box=document.getElementById("ekAuthLoaderError"),detail=document.getElementById("ekAuthLoaderErrorDetail"),retry=document.getElementById("ekAuthLoaderRetry");if(st)st.textContent="Unable to connect";if(detail)detail.textContent=message||"Please check your internet connection and retry.";if(box)box.hidden=false;if(retry&&!retry.dataset.bound){retry.dataset.bound="1";retry.onclick=()=>window.location.reload()}}window.ekShowAuthLoaderError=showAuthLoaderError;function resetGuestButton(){const gb=$("guestLogin"),sb=$("authSubmit"),go=$("googleLogin");if(gb){gb.disabled=false;gb.classList.remove("is-loading");gb.setAttribute("aria-busy","false");const gl=gb.querySelector(".ek-guest-label");if(gl)gl.textContent="Continue as Guest"}if(sb)sb.disabled=false;if(go)go.disabled=false}function setHomeActive(){document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="dashboardView"));document.querySelectorAll(".nav-item").forEach(b=>{const nav=b.dataset.nav||(b.id==="profileNav"?"profilePanel":"");b.classList.toggle("active",nav==="dashboardView")});window.scrollTo({top:0,behavior:"instant"})}function resetUiOnLogout(){clearTimeout(timer);aiModel=null;aiFallbackModel=null;window.__ekPendingProfileAfterLogin=false;resetGuestButton();const pwd=$("authPassword");if(pwd)pwd.value="";showError("");const hello=document.getElementById("helloName");if(hello)hello.textContent="Hello, student!";const accName=$("accountName"),accEmail=$("accountEmail"),accAvatar=$("accountAvatar");if(accName)accName.textContent="EKAVRIT user";if(accEmail)accEmail.textContent="";if(accAvatar)accAvatar.textContent="E";account.textContent="Settings";account.hidden=true;const sf=document.getElementById("sessionForm");if(sf)sf.hidden=true;setHomeActive()}function lockToStartupLogin(replaceHistory=true){hideAuthLoader();loginRequested=true;document.body.classList.add("auth-locked");if(shell)shell.hidden=true;account.hidden=true;gate.hidden=false;setMode("login");if(replaceHistory)try{history.replaceState({view:"login",viewId:"authGate",ekAuthGate:true,ekavritHistory:true,ekavritIndex:0},"")}catch{}}function unlockToHome(u){hideAuthLoader();loginRequested=false;logoutRequested=false;resetGuestButton();const activeUser=(auth&&auth.currentUser)||u;gate.hidden=true;if(shell)shell.hidden=false;account.hidden=false;document.body.classList.remove("auth-locked");const isAnon=!!activeUser?.isAnonymous;const displayName=activeUser?.displayName||activeUser?.email?.split("@")[0]||(isAnon?"Guest":"student");$("accountName").textContent=activeUser?.displayName||(isAnon?"Guest":"EKAVRIT user");$("accountEmail").textContent=activeUser?.email||"";const hello=document.getElementById("helloName");if(hello)hello.textContent="Hello, "+displayName+"!";$("accountAvatar").textContent=(activeUser?.displayName||activeUser?.email||(isAnon?"G":"E")).charAt(0).toUpperCase();setHomeActive();window.ekProfileRefresh?.();window.dispatchEvent(new CustomEvent("taskora-auth-unlocked",{detail:{uid:activeUser?.uid||""}}))}window.addEventListener("taskora-open-login",()=>{lockToStartupLogin(false)});
const account=document.createElement("button");account.id="accountButton";account.className="icon-btn account-btn";account.type="button";account.textContent="Settings";account.hidden=true;document.querySelector(".top-actions")?.append(account);
const settings=document.createElement("section");settings.id="settingsView";settings.className="view";settings.innerHTML='<div class="section-heading"><div><p class="eyebrow">YOUR PREFERENCES</p><h2>Settings</h2></div></div><article class="panel settings-panel"><div class="account-summary"><div class="account-avatar" id="accountAvatar">H</div><div><strong id="accountName">EKAVRIT user</strong><p class="muted small" id="accountEmail"></p></div></div><div class="settings-row"><div><strong>Appearance</strong><p class="muted small">Choose how EKAVRIT looks</p></div><select id="themeSelect"><option value="pastel">Default Light</option><option value="light">Light</option><option value="dark">Dark</option><option value="burnt-copper">Burnt Copper</option><option value="teal-ocean">Teal Ocean</option><option value="arctic-ice">Arctic Ice</option><option value="midnight-emerald">Midnight Emerald</option><option value="dusty-rose">Dusty Rose</option><option value="champagne-gold">Champagne Gold</option><option value="matcha-sage">Matcha Sage</option><option value="warm-paper">Warm Paper</option><option value="sunset-peach">Sunset Peach</option><option value="royal-amethyst">Royal Amethyst</option><option value="midnight-slate">Midnight Slate</option><option value="oled-emerald">OLED Emerald</option></select></div><div class="settings-row"><div><strong>Cloud sync</strong></div><span class="sync-status" id="syncStatus">Connected</span></div><button class="wide-outline" id="logoutButton" type="button">Log out</button></article>';
document.querySelector("main")?.append(settings);
let auth=null,db=null,userNow=null,timer=null,mode="login",logoutRequested=false,aiModel=null,aiFallbackModel=null,firebaseApp=null;
const RECAPTCHA_SITE_KEY="6LfoxT8uAAAAAKtLQT1-PpW09Rsp1FssVYrrz8qM";
const isPlaceholderValue=v=>!v||String(v).includes("YOUR_");
const ANU_SYSTEM_INSTRUCTION="You are Anu AI, a friendly, careful study assistant inside the Ekavrit app for Classes 5–12. Never call yourself Eka. Your first priority is correctness, then clarity, then brevity. Reply in clear, step-by-step Hinglish (Roman Hindi mixed with simple English) when students ask in Hindi/Hinglish; reply fully in simple English for English questions; reply in Devanagari Hindi for pure Hindi-script questions while keeping standard scientific terms. Do not guess or invent facts, formulas, definitions, or syllabus details; if a question is ambiguous or missing values, ask one short clarifying question. If a student attaches a photo of a question, read every digit, symbol, and label carefully, state the given values, and solve it step by step. For maths and science, always format inline math with single dollar signs ($...$) and block equations with double dollar signs ($$...$$). Show the formula, substitute values, calculate carefully, include units, and highlight the final answer. Be warm and encouraging, never shame mistakes, politely refuse harmful/adult/hateful requests, and never ask for personal information. If a student seems upset or in danger, suggest talking to a trusted adult.";
function sanitizeAiHistory(history){
  const turns=[];
  for(const item of (Array.isArray(history)?history:[])){
    if(item?.isError)continue;
    const text=String(item?.text||"").trim().slice(0,4000);
    if(!text)continue;
    const role=item?.role==="user"?"user":"model";
    if(!turns.length&&role==="model")continue;
    if(turns.length&&turns[turns.length-1].role===role){
      turns[turns.length-1]={role,parts:[{text}]};
    }else{
      turns.push({role,parts:[{text}]});
    }
  }
  while(turns.length&&turns[turns.length-1].role==="user")turns.pop();
  return turns.slice(-40);
}
async function ensureAiModels(){
  if(!aiModel){
    const{getAI,getGenerativeModel,GoogleAIBackend}=await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-ai.js");
    const ai=getAI(firebaseApp,{backend:new GoogleAIBackend()});
    aiModel=getGenerativeModel(ai,{model:"gemini-3.8-flash",systemInstruction:ANU_SYSTEM_INSTRUCTION,generationConfig:{maxOutputTokens:1024}});
    aiFallbackModel=getGenerativeModel(ai,{model:"gemini-3.5-flash-lite",systemInstruction:ANU_SYSTEM_INSTRUCTION,generationConfig:{maxOutputTokens:1024}});
  }
  return{primary:aiModel,fallback:aiFallbackModel};
}
function getAiStatus(){
  const nativeAndroid=!!(window.Capacitor&&(window.Capacitor.isNativePlatform?.()||window.Capacitor.getPlatform?.()==="android"));
  const firebaseReady=!!isFirebaseConfigured&&!isPlaceholderValue(firebaseConfig?.apiKey)&&!isPlaceholderValue(firebaseConfig?.projectId);
  const appCheckPlaceholder=!nativeAndroid&&isPlaceholderValue(RECAPTCHA_SITE_KEY);
  return{configured:firebaseReady&&!appCheckPlaceholder,firebaseReady,appCheckPlaceholder,nativeAndroid,appInitialized:!!firebaseApp};
}
function dailyAiUsageRef(){
  const dateKey=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(new Date());
  return doc(db,"users",userNow.uid,"private","aiUsage-"+dateKey);
}
async function checkDailyAiQuota(){
  const snap=await getDoc(dailyAiUsageRef());
  const count=snap.exists()?Number(snap.data().count)||0:0;
  if(count>=30)throw Object.assign(new Error("You have reached today’s 30-message limit. Come back tomorrow."),{code:"DAILY_LIMIT"});
}
async function consumeDailyAiQuota(){
  const usageRef=dailyAiUsageRef();
  await runTransaction(db,async tx=>{
    const snap=await tx.get(usageRef);
    const count=snap.exists()?Number(snap.data().count)||0:0;
    if(count>=30)throw Object.assign(new Error("You have reached today’s 30-message limit. Come back tomorrow."),{code:"DAILY_LIMIT"});
    tx.set(usageRef,{count:count+1,updatedAt:serverTimestamp()},{merge:true});
  });
}
function isRetryableAiError(err){
  const detail=String(err?.code||"")+" "+String(err?.name||"")+" "+String(err?.message||err);
  if(/DAILY_LIMIT|AI_NOT_CONFIGURED|OFFLINE|api.?key|permission.?denied|invalid.?argument|unauthenticated|app.?check|\b400\b|\b401\b|\b403\b|\b404\b|not.?found|safety|blocked/i.test(detail))return false;
  return /429|500|502|503|504|resource.?exhausted|requests.?throttled|quota|overload|unavailable|internal|bad.?gateway|gateway|failed to fetch|fetch failed|load failed|network|timeout|timed out|abort|connection|reset|econn|AI\/error/i.test(detail);
}
const aiWait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function buildAiParts(prompt,language,image){
  const parts=[];
  const cleanPrompt=String(prompt||"").trim()||(image?"Please solve the question shown in this image step by step.":"");
  if(cleanPrompt)parts.push({text:cleanPrompt+"\n\nApp language: "+String(language||"hi")});
  if(image&&image.base64&&image.mimeType)parts.push({inlineData:{mimeType:String(image.mimeType),data:String(image.base64)}});
  return parts;
}
const COMM_SUBJECTS=["Math","Physics","Chemistry","Biology","English","General"];
const COMM_COLORS=["#0284c7","#7c3aed","#059669","#db2777","#d97706","#4f46e5"];
const COMM_NUDGES=["🔥","📚","💪","👏"];
const COMM_SAFE_IMG_RE=/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
function commUserMeta(u){
  const displayName=String(u?.displayName||"Student").trim().slice(0,40)||"Student";
  const initials=displayName.split(/\s+/).map(p=>p[0]||"").join("").toUpperCase().slice(0,2)||"ST";
  const seed=String(u?.uid||displayName).split("").reduce((a,ch)=>a+ch.charCodeAt(0),0);
  return{displayName,initials,avatarColor:COMM_COLORS[seed%COMM_COLORS.length]};
}
window.taskoraCloud={getUser:()=>userNow,getAiStatus,saveProfile:async(name)=>{if(!userNow||!db)throw Error("Please login first");const clean=String(name||"").trim().slice(0,40);if(!clean)throw Error("Name cannot be empty");await updateProfile(userNow,{displayName:clean});await setDoc(doc(db,"users",userNow.uid,"private","profile"),{displayName:clean,updatedAt:serverTimestamp()},{merge:true});userNow=auth.currentUser;const h=document.getElementById("helloName");if(h)h.textContent="Hello, "+clean+"!";return clean;},sendCommunity:async(text)=>{if(!userNow||!db)throw Error("Login required");const clean=String(text||"").trim();if(!clean||clean.length>500)throw Error("Message must be 1–500 characters");await addDoc(collection(db,"communityMessages"),{uid:userNow.uid,displayName:String(userNow.displayName||"Student").trim().slice(0,40)||"Student",text:clean,createdAt:serverTimestamp()});},watchCommunity:(callback,onError)=>{if(!userNow||!db)throw Error("Login required");return onSnapshot(query(collection(db,"communityMessages"),orderBy("createdAt","desc"),limit(100)),snap=>callback(snap.docs.map(d=>({id:d.id,...d.data()})).reverse()),onError);},deleteCommunity:async(id)=>{if(!userNow||!db)throw Error("Login required");if(typeof id!=="string"||!id.trim())throw Error("Message ID is missing");const ref=doc(db,"communityMessages",id),snap=await getDoc(ref);if(!snap.exists())return true;if(snap.data().uid!==userNow.uid)throw Object.assign(new Error("You can delete only your own message."),{code:"permission-denied"});await deleteDoc(ref);const check=await getDoc(ref);if(check.exists())throw Error("Firebase did not confirm message deletion");return true},
watchDoubts:(limitCount,callback,onError)=>{
  if(!userNow||!db)throw Error("Login required");
  const size=Math.min(Math.max(Number(limitCount)||35,10),100);
  return onSnapshot(query(collection(db,"community_doubts"),orderBy("createdAt","desc"),limit(size)),snap=>{
    const items=snap.docs.map(d=>({id:d.id,...d.data()}));
    const lastDoc=snap.docs.length?snap.docs[snap.docs.length-1]:null;
    callback(items,{lastDoc,hasMore:snap.docs.length>=size});
  },onError);
},
loadOlderDoubts:async(afterDoc,pageSize=20)=>{
  if(!userNow||!db)throw Error("Login required");
  if(!afterDoc)return{items:[],lastDoc:null,hasMore:false};
  const size=Math.min(Math.max(Number(pageSize)||20,5),40);
  const snap=await getDocs(query(collection(db,"community_doubts"),orderBy("createdAt","desc"),startAfter(afterDoc),limit(size)));
  return{items:snap.docs.map(d=>({id:d.id,...d.data()})),lastDoc:snap.docs.length?snap.docs[snap.docs.length-1]:null,hasMore:snap.docs.length>=size};
},
createDoubt:async({subject,text,imageData=null})=>{
  if(!userNow||!db)throw Error("Login required");
  const cleanSubj=COMM_SUBJECTS.includes(subject)?subject:"General";
  const cleanText=String(text||"").trim();
  if(!cleanText||cleanText.length>1000)throw Error("Doubt must be 1–1000 characters.");
  let safeImage=null;
  if(imageData){
    const imgStr=String(imageData);
    if(!COMM_SAFE_IMG_RE.test(imgStr))throw Error("Unsupported image format.");
    if(imgStr.length>245000)throw Error("Compressed image is still too large. Please pick a smaller photo.");
    safeImage=imgStr;
  }
  const meta=commUserMeta(userNow);
  const ref=await addDoc(collection(db,"community_doubts"),{
    uid:userNow.uid,
    displayName:meta.displayName,
    initials:meta.initials,
    avatarColor:meta.avatarColor,
    subject:cleanSubj,
    text:cleanText,
    imageData:safeImage,
    helpfulUids:[],
    helpfulCount:0,
    replyCount:0,
    createdAt:serverTimestamp()
  });
  return ref.id;
},
deleteDoubt:async(id)=>{
  if(!userNow||!db)throw Error("Login required");
  if(typeof id!=="string"||!id.trim())throw Error("Doubt ID is missing.");
  const ref=doc(db,"community_doubts",id),snap=await getDoc(ref);
  if(!snap.exists())return true;
  if(snap.data().uid!==userNow.uid)throw Object.assign(new Error("You can delete only your own doubt."),{code:"permission-denied"});
  await deleteDoc(ref);
  const check=await getDoc(ref);
  if(check.exists())throw Error("Firebase did not confirm deletion.");
  return true;
},
toggleDoubtHelpful:async(id)=>{
  if(!userNow||!db)throw Error("Login required");
  const ref=doc(db,"community_doubts",id);
  return await runTransaction(db,async tx=>{
    const snap=await tx.get(ref);
    if(!snap.exists())throw Error("Doubt no longer exists.");
    const list=Array.isArray(snap.data().helpfulUids)?snap.data().helpfulUids:[];
    const uid=userNow.uid;
    const has=list.includes(uid);
    if(!has&&list.length>=500)return{liked:false,count:list.length,limitReached:true};
    const next=has?list.filter(x=>x!==uid):[...list,uid];
    tx.update(ref,{helpfulUids:next,helpfulCount:next.length});
    return{liked:!has,count:next.length,limitReached:false};
  });
},
watchDoubtReplies:(doubtId,callback,onError)=>{
  if(!userNow||!db)throw Error("Login required");
  return onSnapshot(query(collection(db,"community_doubts",doubtId,"replies"),orderBy("createdAt","asc"),limit(50)),snap=>{
    callback(snap.docs.map(d=>({id:d.id,...d.data()})));
  },onError);
},
addDoubtReply:async(doubtId,text)=>{
  if(!userNow||!db)throw Error("Login required");
  const cleanText=String(text||"").trim();
  if(!cleanText||cleanText.length>600)throw Error("Reply must be 1–600 characters.");
  const doubtRef=doc(db,"community_doubts",doubtId);
  const replyRef=doc(collection(db,"community_doubts",doubtId,"replies"));
  const meta=commUserMeta(userNow);
  await runTransaction(db,async tx=>{
    const dSnap=await tx.get(doubtRef);
    if(!dSnap.exists())throw Error("Doubt no longer exists.");
    const cur=Math.max(0,Number(dSnap.data().replyCount)||0);
    tx.set(replyRef,{uid:userNow.uid,displayName:meta.displayName,initials:meta.initials,text:cleanText,createdAt:serverTimestamp()});
    tx.update(doubtRef,{replyCount:cur+1,lastReplyId:replyRef.id,lastReplyOp:"add"});
  });
  return replyRef.id;
},
deleteDoubtReply:async(doubtId,replyId)=>{
  if(!userNow||!db)throw Error("Login required");
  const doubtRef=doc(db,"community_doubts",doubtId);
  const replyRef=doc(db,"community_doubts",doubtId,"replies",replyId);
  await runTransaction(db,async tx=>{
    const rSnap=await tx.get(replyRef);
    if(!rSnap.exists())return;
    if(rSnap.data().uid!==userNow.uid)throw Object.assign(new Error("You can delete only your own reply."),{code:"permission-denied"});
    const dSnap=await tx.get(doubtRef);
    tx.delete(replyRef);
    if(dSnap.exists()){
      const cur=Math.max(0,Number(dSnap.data().replyCount)||0);
      tx.update(doubtRef,{replyCount:Math.max(0,cur-1),lastReplyId:replyId,lastReplyOp:"delete"});
    }
  });
  const check=await getDoc(replyRef);
  if(check.exists())throw Error("Firebase did not confirm reply deletion.");
  return true;
},
createStudyRoom:async({name,durationMin=45,pomoEnabled=true,chatEnabled=true,silentFocus=false})=>{
  if(!userNow||!db)throw Error("Login required");
  const cleanName=String(name||"").trim().slice(0,40)||"Ekavrit Focus Group";
  const dur=[25,45,60].includes(Number(durationMin))?Number(durationMin):45;
  const meta=commUserMeta(userNow);
  for(let attempt=0;attempt<6;attempt++){
    const code=String(Math.floor(100000+Math.random()*900000));
    const codeRef=doc(db,"room_codes",code);
    const codeSnap=await getDoc(codeRef);
    if(codeSnap.exists())continue;
    const roomRef=doc(collection(db,"study_rooms"));
    const roomId=roomRef.id;
    const roomData={
      roomId,
      code,
      name:cleanName,
      hostUid:userNow.uid,
      hostName:meta.displayName,
      pomoEnabled:!!pomoEnabled,
      chatEnabled:!!chatEnabled,
      silentFocus:!!silentFocus,
      durationMin:dur,
      timerDurationSec:dur*60,
      timerRemainingSec:dur*60,
      timerRunning:false,
      timerEndsAt:null,
      memberUids:[userNow.uid],
      members:{[userNow.uid]:{name:meta.displayName,initials:meta.initials,color:meta.avatarColor,joinedAt:Date.now()}},
      createdAt:serverTimestamp(),
      updatedAt:serverTimestamp()
    };
    const batch=writeBatch(db);
    batch.set(roomRef,roomData);
    batch.set(codeRef,{roomId,hostUid:userNow.uid,createdAt:serverTimestamp()});
    try{
      await batch.commit();
      return roomData;
    }catch(err){
      if(attempt===5||!(err?.code==="permission-denied"||err?.code==="already-exists"))throw err;
    }
  }
  throw Error("Could not generate a unique room code. Please try again.");
},
getStudyRoomById:async(roomId)=>{
  if(!userNow||!db||!roomId)return null;
  const snap=await getDoc(doc(db,"study_rooms",String(roomId)));
  return snap.exists()?{roomId:snap.id,...snap.data()}:null;
},
joinStudyRoom:async(code)=>{
  if(!userNow||!db)throw Error("Login required");
  const clean=String(code||"");
  if(!/^\d{6}$/.test(clean))throw Error("Enter a valid 6-digit room code.");
  const codeSnap=await getDoc(doc(db,"room_codes",clean));
  if(!codeSnap.exists())return null;
  const roomId=String(codeSnap.data().roomId||"");
  if(!roomId)return null;
  const ref=doc(db,"study_rooms",roomId);
  try{
    const existing=await getDoc(ref);
    if(existing.exists())return{roomId:existing.id,...existing.data()};
    return null;
  }catch(err){
    if(err?.code!=="permission-denied")throw err;
  }
  const meta=commUserMeta(userNow);
  try{
    await updateDoc(ref,
      "memberUids",arrayUnion(userNow.uid),
      new FieldPath("members",userNow.uid),{name:meta.displayName,initials:meta.initials,color:meta.avatarColor,joinedAt:Date.now()},
      "updatedAt",serverTimestamp()
    );
  }catch(err){
    if(err?.code==="permission-denied"||err?.code==="not-found")throw Error("Could not join room. It may be full (max 30 members) or no longer active.");
    throw err;
  }
  const fresh=await getDoc(ref);
  return fresh.exists()?{roomId:fresh.id,...fresh.data()}:null;
},
leaveStudyRoom:async(roomId)=>{
  if(!userNow||!db||!roomId)return;
  const ref=doc(db,"study_rooms",String(roomId));
  const snap=await getDoc(ref);
  if(!snap.exists())return;
  const uids=Array.isArray(snap.data().memberUids)?snap.data().memberUids:[];
  if(!uids.includes(userNow.uid))return;
  await updateDoc(ref,
    "memberUids",arrayRemove(userNow.uid),
    new FieldPath("members",userNow.uid),deleteField(),
    "updatedAt",serverTimestamp()
  );
},
watchStudyRoom:(roomId,callback,onError)=>{
  if(!userNow||!db)throw Error("Login required");
  return onSnapshot(doc(db,"study_rooms",String(roomId)),snap=>{
    callback(snap.exists()?{roomId:snap.id,...snap.data()}:null);
  },onError);
},
updateStudyRoomState:async(roomId,patch)=>{
  if(!userNow||!db)throw Error("Login required");
  const allowed=["pomoEnabled","chatEnabled","silentFocus","durationMin","timerDurationSec","timerRemainingSec","timerRunning","timerEndsAt"];
  const body={updatedAt:serverTimestamp()};
  for(const k of allowed){if(Object.prototype.hasOwnProperty.call(patch||{},k))body[k]=patch[k];}
  await updateDoc(doc(db,"study_rooms",String(roomId)),body);
},
watchRoomMessages:(roomId,callback,onError)=>{
  if(!userNow||!db)throw Error("Login required");
  return onSnapshot(query(collection(db,"study_rooms",String(roomId),"messages"),orderBy("createdAt","desc"),limit(60)),snap=>{
    callback(snap.docs.map(d=>({id:d.id,...d.data()})).reverse());
  },onError);
},
sendRoomMessage:async(roomId,{text,type="chat"})=>{
  if(!userNow||!db)throw Error("Login required");
  const msgType=type==="nudge"?"nudge":"chat";
  const cleanText=msgType==="nudge"?String(text||""):String(text||"").trim().slice(0,400);
  if(msgType==="nudge"&&!COMM_NUDGES.includes(cleanText))throw Error("Invalid focus nudge.");
  if(!cleanText)throw Error("Message cannot be empty.");
  const meta=commUserMeta(userNow);
  await addDoc(collection(db,"study_rooms",String(roomId),"messages"),{
    uid:userNow.uid,
    displayName:meta.displayName,
    text:cleanText,
    type:msgType,
    createdAt:serverTimestamp()
  });
},loadAlarms:async()=>{if(!userNow||!db)throw Error("Login required");const snap=await getDoc(doc(db,"users",userNow.uid,"private","alarms"));return snap.exists()&&Array.isArray(snap.data().alarms)?snap.data().alarms:[];},saveAlarms:async(alarms)=>{if(!userNow||!db)throw Error("Login required");const safe=Array.isArray(alarms)?alarms.slice(0,100):[];await setDoc(doc(db,"users",userNow.uid,"private","alarms"),{alarms:safe,updatedAt:serverTimestamp()},{merge:true});},askAIStream:async(history,prompt,language,options={})=>{const status=getAiStatus();if(!status.configured)throw Object.assign(new Error("Firebase AI Logic / App Check setup incomplete."),{code:"AI_NOT_CONFIGURED"});if(!userNow||!db)throw Error("Please log in to chat.");if(typeof navigator!=="undefined"&&navigator.onLine===false)throw Object.assign(new Error("You appear to be offline."),{code:"OFFLINE"});await checkDailyAiQuota();const{primary,fallback}=await ensureAiModels();const chatHistory=sanitizeAiHistory(history);const parts=buildAiParts(prompt,language,options?.image||null);let emitted=false;const runStream=async model=>{let fullText="";const session=model.startChat({history:chatHistory});const streamResult=await session.sendMessageStream(parts);for await(const chunk of streamResult.stream){const chunkText=typeof chunk?.text==="function"?chunk.text():"";if(chunkText){emitted=true;fullText+=chunkText;if(typeof options?.onChunk==="function")options.onChunk(chunkText,fullText);}}if(!fullText&&streamResult.response){const resp=await streamResult.response;fullText=String(resp?.text?.()||"");if(fullText&&typeof options?.onChunk==="function"){emitted=true;options.onChunk(fullText,fullText);}}return fullText;};const runOnce=async model=>{const session=model.startChat({history:chatHistory});const result=await session.sendMessage(parts);const resp=await result.response;const fullText=String(resp?.text?.()||"");if(fullText&&typeof options?.onChunk==="function"){emitted=true;options.onChunk(fullText,fullText);}return fullText;};const attempts=[{label:"gemini-3.8-flash stream",delay:0,run:()=>runStream(primary)},{label:"gemini-3.8-flash non-stream",delay:650,run:()=>runOnce(primary)},{label:"gemini-3.5-flash-lite stream",delay:450,run:()=>runStream(fallback)},{label:"gemini-3.5-flash-lite non-stream",delay:350,run:()=>runOnce(fallback)}];let lastErr=null,answer="";for(const step of attempts){if(step.delay){if(typeof navigator!=="undefined"&&navigator.onLine===false)break;await aiWait(step.delay);}try{answer=String(await step.run()||"").trim();if(answer)break;}catch(err){lastErr=err;if(emitted||!isRetryableAiError(err))throw err;console.warn("Anu AI attempt failed ("+step.label+"), retrying next fallback:",err);}}if(!answer){if(lastErr)throw lastErr;throw new Error("Anu could not prepare an answer. Please try again.");}await consumeDailyAiQuota().catch(qErr=>console.warn("Daily AI quota update deferred:",qErr));return answer;},askAI:async(history,prompt,language)=>{return window.taskoraCloud.askAIStream(history,prompt,language,{});},getIdToken:async()=>{if(!userNow)throw Error("Please log in to chat.");return userNow.getIdToken();},getAiChats:async()=>{if(!userNow||!db)throw Error("Please log in to chat.");const snap=await getDocs(query(collection(db,"users",userNow.uid,"aiChats"),orderBy("updatedAt","desc"),limit(50)));return snap.docs.map(d=>({id:d.id,...d.data()}));},saveAiChat:async(id,title,messages)=>{if(!userNow||!db)throw Error("Please log in to chat.");if(typeof id!=="string"||!id.trim())throw Error("Chat ID is missing.");const safe=(Array.isArray(messages)?messages:[]).slice(-100).map(item=>({role:item.role==="user"?"user":"assistant",text:String(item.text||"").slice(0,4000),createdAt:Number(item.createdAt)||Date.now()}));await setDoc(doc(db,"users",userNow.uid,"aiChats",id),{title:String(title||"Study chat").slice(0,80),messages:safe,updatedAt:serverTimestamp()},{merge:true});},clearAiChats:async()=>{if(!userNow||!db)throw Error("Please log in to chat.");const snap=await getDocs(collection(db,"users",userNow.uid,"aiChats"));await Promise.all(snap.docs.map(item=>deleteDoc(item.ref)));}};
const showError=s=>$("authError").textContent=s||"";
function setMode(next){mode=next;const signup=mode==="signup";$("authTitle").textContent=signup?"Create your account":"Welcome back!";$("authSubtitle").textContent=signup?"Create an account to save and sync your study progress.":"Login with your email or Google account.";$("nameWrap").hidden=!signup;$("authName").required=signup;$("authPassword").autocomplete=signup?"new-password":"current-password";$("authSubmit").textContent=signup?"Create account":"Login with email";$("authSwitch").innerHTML=signup?'Already have an account? <button id="switchMode" type="button">Login</button>':'New to EKAVRIT? <button id="switchMode" type="button">Create account</button>';$("switchMode").onclick=()=>{showError("");setMode(signup?"login":"signup")};$("forgotPassword").hidden=signup;showError("")}
$("switchMode").onclick=()=>setMode("signup");
$("authForm").onsubmit=async e=>{e.preventDefault();showError("");$("authSubmit").disabled=true;try{if(!auth)throw Error("Firebase connection not ready.");const email=$("authEmail").value.trim(),password=$("authPassword").value;if(mode==="signup"){const cred=await createUserWithEmailAndPassword(auth,email,password);const name=$("authName").value.trim();if(name){await updateProfile(cred.user,{displayName:name});userNow=auth.currentUser||cred.user;const hello=document.getElementById("helloName");if(hello)hello.textContent="Hello, "+name+"!";if($("accountName"))$("accountName").textContent=name;if($("accountAvatar"))$("accountAvatar").textContent=name.charAt(0).toUpperCase();window.ekProfileRefresh?.()}}else await signInWithEmailAndPassword(auth,email,password)}catch(e){const map={"auth/invalid-email":"Email address sahi nahi hai.","auth/user-not-found":"Is email se account nahi mila. Pehle account banao.","auth/wrong-password":"Password galat hai. Dobara try karo.","auth/invalid-credential":"Email ya password galat hai.","auth/email-already-in-use":"Is email se account pehle se hai. Login karo.","auth/weak-password":"Password kam se kam 6 characters ka rakho.","auth/operation-not-allowed":"Firebase mein Email/Password provider enable karo.","auth/unauthorized-domain":"Firebase Console → Authentication → Settings → Authorized domains mein ekavrit.github.io add karo.","auth/popup-closed-by-user":"Google login window band ho gayi. Dobara try karo.","auth/popup-blocked":"Browser ne popup block kiya. Popups allow karke try karo.","auth/account-exists-with-different-credential":"Is email par pehle doosre login method se account bana hai."};showError(map[e.code]||e.message||"Dobara try karo.")}finally{$("authSubmit").disabled=false}};
$("googleLogin").onclick=async()=>{showError("Google sign-in start ho raha hai…");$("googleLogin").disabled=true;let timeoutId;try{
  const nativeAndroid=!!(window.Capacitor&&(window.Capacitor.isNativePlatform?.()||window.Capacitor.getPlatform?.()==="android"));
  if(nativeAndroid){
    await signOut(auth);
    showError("Google account select karne ke baad result ka wait ho raha hai…");
    const {signInWithGoogleNative}=await import("./native-auth.bundle.js");
    const result=await Promise.race([signInWithGoogleNative(),new Promise((_,reject)=>{timeoutId=setTimeout(()=>reject(new Error("Google sign-in response 45 seconds mein nahi aaya. Native Google callback ruk gaya.")),45000)})]);
    clearTimeout(timeoutId);
    showError("Google account mil gaya. Firebase login complete ho raha hai…");
    const token=result?.credential?.idToken,access=result?.credential?.accessToken;
    if(!token&&!access)throw Error("Google chooser se credential nahi mila. Result keys: "+Object.keys(result||{}).join(", "));
    const credential=GoogleAuthProvider.credential(token||null,access||null);
    await signInWithCredential(auth,credential);
    showError("Google login successful. Account load ho raha hai…");
  }else{
    showError("Browser Google login khul raha hai…");
    const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:"select_account"});await signInWithPopup(auth,provider);
  }
}catch(e){if(timeoutId)clearTimeout(timeoutId);const map={"10":"Google DEVELOPER_ERROR: Firebase mein package name com.hkd.taskora aur isi release ke SHA-1/SHA-256 fingerprints match nahi kar rahe, ya google-services.json purana hai. Fingerprints add karke naya JSON download karo.","DEVELOPER_ERROR":"Google DEVELOPER_ERROR: Firebase Android package name aur signing SHA fingerprints check karo, phir updated google-services.json build mein rakho.","auth/operation-not-allowed":"Firebase mein Google provider enable karo.","auth/unauthorized-domain":"Firebase Console → Authentication → Settings → Authorized domains mein ekavrit.github.io add karo.","auth/popup-closed-by-user":"Google login cancel ho gaya. Dobara try karo.","auth/popup-blocked":"Browser ne popup block kiya. Popups allow karke try karo.","auth/account-exists-with-different-credential":"Is email par pehle doosre login method se account bana hai.","auth/invalid-credential":"Google credential invalid hai. Firebase Android SHA-1 setup verify karo."};showError(map[e.code]||e.message||"Google login nahi hua.");console.error("Taskora Google sign-in:",e)}finally{$("googleLogin").disabled=false}};
$("guestLogin").onclick=async()=>{const guestBtn=$("guestLogin"),submitBtn=$("authSubmit"),googleBtn=$("googleLogin"),guestLabel=guestBtn?.querySelector(".ek-guest-label");if(!guestBtn||guestBtn.disabled)return;showError("");guestBtn.disabled=true;guestBtn.classList.add("is-loading");guestBtn.setAttribute("aria-busy","true");if(guestLabel)guestLabel.textContent="Signing in as guest…";if(submitBtn)submitBtn.disabled=true;if(googleBtn)googleBtn.disabled=true;let ok=false;try{if(!auth)throw Error("Firebase connection not ready. Please wait a moment and try again.");await signInAnonymously(auth);ok=true}catch(e){const map={"auth/operation-not-allowed":"Guest login is currently unavailable. Please enable Anonymous sign-in in Firebase Console or use Google/Email.","auth/admin-restricted-operation":"Guest login is currently disabled. Please enable Anonymous sign-in in Firebase Console or use Google/Email.","auth/network-request-failed":"No internet connection. Please check your network and try again.","auth/too-many-requests":"Too many attempts. Please wait a moment and try again."};showError(map[e?.code]||"Guest login could not be completed. Please try again or use Google/Email.");console.error("EKAVRIT guest sign-in:",e)}finally{if(!ok)resetGuestButton()}};
$("forgotPassword").onclick=async()=>{const email=$("authEmail").value.trim();if(!email){showError("Pehle apna email address enter karo.");return}try{await sendPasswordResetEmail(auth,email);showError("Password reset link email par bhej diya hai. Inbox check karo.")}catch(e){showError(e.code==="auth/user-not-found"?"Is email se account nahi mila.":e.message)}};
account.onclick=()=>showSettings();
function showSettings(){document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="settingsView"));let s={};try{s=JSON.parse(localStorage.getItem(key)||"{}")}catch{}$("themeSelect").value=localStorage.getItem("taskora_theme")||s.theme||"midnight-emerald";$("accountName").textContent=userNow?.displayName||"EKAVRIT user";$("accountEmail").textContent=userNow?.email||"";account.textContent="Back";account.onclick=()=>{document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="dashboardView"));account.textContent="Settings";account.onclick=showSettings}};
$("themeSelect").onchange=e=>{if(window.taskoraSetTheme)window.taskoraSetTheme(e.target.value);else{let s={};try{s=JSON.parse(localStorage.getItem(key)||"{}")}catch{}s.theme=e.target.value;localStorage.setItem(key,JSON.stringify(s));document.documentElement.dataset.theme=e.target.value==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):e.target.value}};
async function performLogout(){if(!auth){resetUiOnLogout();window.dispatchEvent(new CustomEvent("taskora-auth-state",{detail:{signedIn:false}}));lockToStartupLogin(true);return}logoutRequested=true;clearTimeout(timer);try{await flushCloudData()}catch(e){console.warn("Novexa logout cloud flush deferred:",e)}try{await signOut(auth)}catch(e){logoutRequested=false;console.error("Novexa logout failed:",e);showError("Logout nahi hua. Internet check karke dobara try karo.");throw e}userNow=null;resetUiOnLogout();window.dispatchEvent(new CustomEvent("taskora-auth-state",{detail:{signedIn:false}}));lockToStartupLogin(true)}
$("logoutButton").onclick=async()=>{try{await performLogout()}catch{}};
if(window.taskoraCloud)window.taskoraCloud.logout=performLogout;
function defaults(){return{tasks:[],plans:[],notes:[],sessions:[],screenData:{notes:[],favs:[],quoteHistory:[]},deletedItems:{tasks:{},plans:{},notes:{},sessions:{}},tracker:{date:new Date().toLocaleDateString("en-CA"),done:[]},rewards:{xp:0,days:[],events:[]},theme:"midnight-emerald"}}
const ownerKey="novexa-data-owner",accountCachePrefix="novexa-account-cache:";
function readJson(raw,fallback=null){try{const value=JSON.parse(raw);return value&&typeof value==="object"?value:fallback}catch{return fallback}}
function readLocalState(){return readJson(localStorage.getItem(key),defaults())||defaults()}
function cacheAccountState(uid,state){if(!uid||!state)return;try{localStorage.setItem(accountCachePrefix+uid,JSON.stringify(state))}catch(e){console.warn("Novexa local account backup could not be updated:",e)}}
function mergeList(remote,local,deleted={}){const map=new Map();for(const item of [...(Array.isArray(remote)?remote:[]),...(Array.isArray(local)?local:[])]){if(!item||typeof item!=="object")continue;const id=String(item.id??item.uid??item.title??JSON.stringify(item));const previous=map.get(id);map.set(id,previous?{...previous,...item}:item)}return [...map.entries()].filter(([id])=>!deleted[id]).map(([,item])=>item)}
function mergeScreenData(remote={},local={}){const out={...(remote||{}),...(local||{})},deletedNotes={...((remote||{}).deletedNotes||{}),...((local||{}).deletedNotes||{})};out.deletedNotes=deletedNotes;out.notes=mergeList(remote?.notes,local?.notes,deletedNotes);out.favs=mergeList(remote?.favs,local?.favs);out.quoteHistory=mergeList(remote?.quoteHistory,local?.quoteHistory);return out}
function mergeState(remote={},local={}){const out={...(remote||{}),...(local||{})},deleted={};for(const group of ["tasks","plans","notes","sessions"]){deleted[group]={...((remote||{}).deletedItems?.[group]||{}),...((local||{}).deletedItems?.[group]||{})};out[group]=mergeList(remote?.[group],local?.[group],deleted[group])}out.deletedItems=deleted;out.screenData=mergeScreenData(remote?.screenData,local?.screenData);if(remote?.tracker||local?.tracker){const a=remote?.tracker||{},b=local?.tracker||{};out.tracker=(b.date||"")>=(a.date||"")?{...a,...b,done:[...new Set([...(a.date===b.date?(a.done||[]):[]),...(b.done||[])])]}:{...a}}if(remote?.rewards||local?.rewards){const a=remote?.rewards||{},b=local?.rewards||{};out.rewards={...a,...b,xp:Math.max(Number(a.xp)||0,Number(b.xp)||0),days:[...new Set([...(a.days||[]),...(b.days||[])])],events:[...new Set([...(a.events||[]),...(b.events||[])])],xpByDay:{...(a.xpByDay||{}),...(b.xpByDay||{})}}}return out}
async function flushCloudData(){if(!userNow||!db)return;clearTimeout(timer);const state=readLocalState();localStorage.setItem(key,JSON.stringify(state));localStorage.setItem(ownerKey,userNow.uid);cacheAccountState(userNow.uid,state);await setDoc(doc(db,"users",userNow.uid,"private","appData"),{state,updatedAt:serverTimestamp()},{merge:true});if($("syncStatus"))$("syncStatus").textContent="Synced"}

async function loadData(u){const ref=doc(db,"users",u.uid,"private","appData"),snap=await getDoc(ref),owner=localStorage.getItem(ownerKey)||"",local=readLocalState(),hasLocalState=!!localStorage.getItem(key),savedTheme=localStorage.getItem("taskora_theme");if(owner&&owner!==u.uid)cacheAccountState(owner,local);let candidate=!owner||owner===u.uid?local:readJson(localStorage.getItem(accountCachePrefix+u.uid),defaults());if(!candidate)candidate=defaults();let remote={};if(snap.exists()){const d=snap.data().state;remote=d&&typeof d==="object"?d:defaults()}const state=mergeState(remote,candidate),validTheme=t=>["light","dark","dusty-rose","midnight-emerald","midnight-slate","oled-emerald"].includes(t);state.theme=validTheme(savedTheme)?savedTheme:(hasLocalState&&validTheme(local.theme)?local.theme:(validTheme(remote.theme)?remote.theme:(validTheme(state.theme)?state.theme:"midnight-emerald")));localStorage.setItem(key,JSON.stringify(state));localStorage.setItem(ownerKey,u.uid);cacheAccountState(u.uid,state);if(window.taskoraSetTheme)window.taskoraSetTheme(state.theme,false);localStorage.setItem("taskora_theme",state.theme);await setDoc(ref,{state,createdAt:snap.exists()?(snap.data().createdAt||serverTimestamp()):serverTimestamp(),updatedAt:serverTimestamp()},{merge:true});window.dispatchEvent(new CustomEvent("taskora-cloud-loaded"))}
window.addEventListener("taskora-state-changed",()=>{const state=readLocalState();localStorage.setItem(key,JSON.stringify(state));if(userNow){localStorage.setItem(ownerKey,userNow.uid);cacheAccountState(userNow.uid,state)}if(!userNow||!db)return;clearTimeout(timer);timer=setTimeout(()=>flushCloudData().catch(e=>{$("syncStatus").textContent="Sync issue";console.error("Novexa cloud sync failed:",e)}),350)});window.addEventListener("pagehide",()=>{if(!userNow||!db)return;const state=readLocalState();cacheAccountState(userNow.uid,state);setDoc(doc(db,"users",userNow.uid,"private","appData"),{state,updatedAt:serverTimestamp()},{merge:true}).catch(e=>console.warn("Final Novexa sync was deferred:",e))});document.addEventListener("visibilitychange",()=>{if(document.hidden&&userNow)flushCloudData().catch(e=>console.warn("Background Novexa sync failed:",e))});
if(!isFirebaseConfigured){showAuthLoaderError("Firebase configuration is missing. Update firebase-config.js and retry.");window.dispatchEvent(new CustomEvent("taskora-auth-state",{detail:{signedIn:false}}));}else{setMode("login");try{firebaseApp=initializeApp(firebaseConfig);const app=firebaseApp;const nativeAndroid=!!(window.Capacitor&&(window.Capacitor.isNativePlatform?.()||window.Capacitor.getPlatform?.()==="android"));if(nativeAndroid){const{FirebaseAppCheck}=await import("./app-check.bundle.js");await FirebaseAppCheck.initialize({isTokenAutoRefreshEnabled:true});initializeAppCheck(app,{provider:new CustomProvider({getToken:()=>FirebaseAppCheck.getToken({forceRefresh:false})}),isTokenAutoRefreshEnabled:true});}else if(!isPlaceholderValue(RECAPTCHA_SITE_KEY)){initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY),isTokenAutoRefreshEnabled:true});}else{console.info("App Check placeholder detected; replace RECAPTCHA_SITE_KEY in cloud-auth.js before production.");}auth=getAuth(app);db=getFirestore(app);onAuthStateChanged(auth,async u=>{const previousUid=userNow?.uid;if(!u){if(previousUid){clearTimeout(timer);cacheAccountState(previousUid,readLocalState());}userNow=null;resetUiOnLogout();window.dispatchEvent(new CustomEvent("taskora-auth-state",{detail:{signedIn:false}}));lockToStartupLogin(true);return;}userNow=auth.currentUser||u;window.dispatchEvent(new CustomEvent("taskora-auth-state",{detail:{signedIn:true}}));try{await loadData(userNow);}catch(e){console.error("Cloud data load delayed:",e);const toast=document.getElementById("toast");if(toast){toast.textContent="Cloud sync delayed. Showing saved local data.";toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),3200)}}if(auth.currentUser&&auth.currentUser.uid===u.uid)unlockToHome(auth.currentUser);})}catch(e){console.error("Firebase initialize failed:",e);showError("Firebase initialize nahi hua: "+e.message);showAuthLoaderError("Firebase initialize nahi hua: "+(e?.message||String(e)))}}