import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup,
  sendPasswordResetEmail, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

const $ = id => document.getElementById(id);
const localKey = "taskora-v1";
const appShell = document.querySelector(".app-shell");
const gate = document.createElement("section");
gate.id = "authGate";
gate.className = "auth-gate";
gate.hidden = true;
gate.innerHTML = `
  <div class="auth-card">
    <div class="auth-brand"><span class="brand-mark">T</span><div><strong>HKD Taskora</strong><small>Your study space, synced</small></div></div>
    <p class="eyebrow">WELCOME TO TASKORA</p>
    <h1 id="authTitle">Sign in to your account</h1>
    <p class="muted auth-subtitle">Your tasks, goals and study plans stay with you across devices.</p>
    <form id="authForm" class="auth-form">
      <label id="nameWrap" hidden>Your name<input id="authName" autocomplete="name" maxlength="60" placeholder="Your name"></label>
      <label>Email address<input id="authEmail" type="email" autocomplete="email" required placeholder="you@example.com"></label>
      <label>Password<input id="authPassword" type="password" minlength="6" autocomplete="current-password" required placeholder="At least 6 characters"></label>
      <button class="primary-btn auth-submit" id="authSubmit" type="submit">Sign in</button>
    </form>
    <button class="google-btn" id="googleSignIn" type="button"><span>G</span> Continue with Google</button>
    <button class="auth-link" id="forgotPassword" type="button">Forgot password?</button>
    <p class="auth-switch"><span id="authSwitchText">New to Taskora?</span> <button id="authSwitch" type="button">Create account</button></p>
    <p class="auth-error" id="authError" role="alert"></p>
    <p class="auth-footnote">By continuing, your account data is stored securely in your own Firebase account.</p>
  </div>`;
document.body.append(gate);

const accountButton = document.createElement("button");
accountButton.id = "accountButton";
accountButton.className = "icon-btn account-btn";
accountButton.type = "button";
accountButton.textContent = "Account";
accountButton.hidden = true;
document.querySelector(".top-actions")?.append(accountButton);

const settings = document.createElement("section");
settings.id = "settingsView";
settings.className = "view";
settings.innerHTML = `
  <div class="section-heading"><div><p class="eyebrow">YOUR PREFERENCES</p><h2>Settings</h2><p class="muted">Manage your account and app appearance.</p></div></div>
  <article class="panel settings-panel">
    <div class="account-summary"><div class="account-avatar" id="accountAvatar">H</div><div><strong id="accountName">Taskora user</strong><p class="muted small" id="accountEmail"></p></div></div>
    <div class="settings-row"><div><strong>Appearance</strong><p class="muted small">Choose how Taskora looks</p></div><select id="themeSelect" aria-label="Choose theme"><option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option></select></div>
    <div class="settings-row"><div><strong>Cloud sync</strong><p class="muted small">Your signed-in account's data</p></div><span class="sync-status" id="syncStatus">Connected</span></div>
    <button class="wide-outline" id="logoutButton" type="button">Log out</button>
    <p class="muted small">To delete your account and cloud data, contact the app owner until the in-app deletion flow is enabled.</p>
  </article>`;
document.querySelector("main")?.append(settings);
accountButton.onclick = () => showSettings();
function showSettings(){
 document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="settingsView"));
 let saved={};try{saved=JSON.parse(localStorage.getItem(localKey)||"{}");}catch{}
 $("themeSelect").value=saved.theme||"light";
 $("accountName").textContent=currentUser?.displayName||"Local preview";
 $("accountEmail").textContent=currentUser?.email||"Firebase connection pending";
 $("logoutButton").disabled=!auth||!currentUser;
 accountButton.textContent="Back";
 accountButton.onclick=()=>{document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="dashboardView"));accountButton.textContent="Settings";accountButton.onclick=showSettings;};
}
$("themeSelect").addEventListener("change",e=>{
 if(window.taskoraSetTheme) window.taskoraSetTheme(e.target.value);
 else {
   let s={};try{s=JSON.parse(localStorage.getItem(localKey)||"{}");}catch{}
   s.theme=e.target.value;localStorage.setItem(localKey,JSON.stringify(s));
   const resolved=e.target.value==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):e.target.value;
   document.documentElement.dataset.theme=resolved;
 }
});
const error = msg => { $("authError").textContent = msg || ""; };
let mode = "login", auth = null, db = null, currentUser = null, syncing = false, syncTimer = null;

function setMode(next){
  mode=next; error("");
  $("authTitle").textContent=mode==="signup"?"Create your Taskora account":"Sign in to your account";
  $("authSubmit").textContent=mode==="signup"?"Create account":"Sign in";
  $("nameWrap").hidden=mode!=="signup";
  $("authPassword").autocomplete=mode==="signup"?"new-password":"current-password";
  $("forgotPassword").hidden=mode!=="login";
  $("authSwitchText").textContent=mode==="signup"?"Already have an account?":"New to Taskora?";
  $("authSwitch").textContent=mode==="signup"?"Sign in":"Create account";
}
$("authSwitch").addEventListener("click",()=>setMode(mode==="login"?"signup":"login"));
$("authForm").addEventListener("submit",async e=>{
  e.preventDefault(); error("");
  if(!auth)return;
  const email=$("authEmail").value.trim(), password=$("authPassword").value;
  $("authSubmit").disabled=true;
  try{
    if(mode==="signup"){
      const cred=await createUserWithEmailAndPassword(auth,email,password);
      const name=$("authName").value.trim();
      if(name) await updateProfile(cred.user,{displayName:name});
    }else await signInWithEmailAndPassword(auth,email,password);
  }catch(err){error(friendlyError(err));}
  finally{$("authSubmit").disabled=false;}
});
$("googleSignIn").addEventListener("click",async()=>{
  error(""); if(!auth)return;
  try{await signInWithPopup(auth,new GoogleAuthProvider());}
  catch(err){error(friendlyError(err));}
});
$("forgotPassword").addEventListener("click",async()=>{
  const email=$("authEmail").value.trim();
  if(!email){error("Pehle apna email address likho.");return;}
  try{await sendPasswordResetEmail(auth,email);error("Password reset link email par bhej diya gaya hai.");}
  catch(err){error(friendlyError(err));}
});
$("logoutButton").addEventListener("click",async()=>{if(auth)await signOut(auth);});

function friendlyError(err){
  const map={
    "auth/invalid-email":"Email address sahi nahi lag raha.",
    "auth/user-not-found":"Is email se account nahi mila. Sign up kar sakte ho.",
    "auth/wrong-password":"Password galat hai. Dobara try karo.",
    "auth/invalid-credential":"Email ya password galat hai.",
    "auth/email-already-in-use":"Is email ka account pehle se hai. Sign in karo.",
    "auth/weak-password":"Password kam-se-kam 6 characters ka hona chahiye.",
    "auth/popup-closed-by-user":"Google sign-in window band ho gayi. Dobara try karo.",
    "auth/unauthorized-domain":"Firebase Console mein GitHub Pages domain ko Authorized domains mein add karo."
  };
  return map[err?.code] || err?.message || "Kuchh problem hui. Dobara try karo.";
}
function defaultState(){
 return {tasks:[],plans:[],tracker:{date:new Date().toLocaleDateString("en-CA"),done:[]},theme:"light"};
}
async function loadUserData(user){
 const ref=doc(db,"users",user.uid,"private","appData");
 const snap=await getDoc(ref);
 if(snap.exists()){
   const data=snap.data().state;
   if(data&&typeof data==="object") localStorage.setItem(localKey,JSON.stringify(data));
 }else{
   let local={};try{local=JSON.parse(localStorage.getItem(localKey)||"{}");}catch{}
   const hasData=(local.tasks?.length||0)+(local.plans?.length||0)+(local.tracker?.done?.length||0)>0;
   let initial=defaultState();
   if(hasData && confirm("Is device par purana Taskora data mila hai. Kya ise tumhare naye account ke Cloud Sync mein copy kar dein? Cancel karoge to fresh account start hoga.")) initial=local;
   await setDoc(ref,{state:initial,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
   localStorage.setItem(localKey,JSON.stringify(initial));
 }
 window.dispatchEvent(new CustomEvent("taskora-cloud-loaded"));
}
function updateAccount(user){
 $("accountName").textContent=user.displayName||"Taskora user";
 $("accountEmail").textContent=user.email||"Google account";
 $("accountAvatar").textContent=(user.displayName||user.email||"H").charAt(0).toUpperCase();
}
window.addEventListener("taskora-state-changed",()=>{
 if(!currentUser||!db||syncing)return;
 clearTimeout(syncTimer);
 syncTimer=setTimeout(async()=>{
   try{
     const state=JSON.parse(localStorage.getItem(localKey)||"{}");
     await setDoc(doc(db,"users",currentUser.uid,"private","appData"),{state,updatedAt:serverTimestamp()},{merge:true});
     $("syncStatus").textContent="Synced";
   }catch(e){$("syncStatus").textContent="Sync issue";console.error("Taskora cloud sync failed",e);}
 },500);
});

if(!isFirebaseConfigured){
  document.body.classList.add("firebase-pending");
  gate.hidden=false;
  gate.innerHTML=`<div class="auth-card setup-card"><div class="auth-brand"><span class="brand-mark">T</span><div><strong>HKD Taskora</strong><small>Secure account setup</small></div></div><p class="eyebrow">ONE-TIME SETUP</p><h1>Connect your Firebase project</h1><p class="muted">Login and cloud sync code is ready, but Firebase project details are not connected yet. Follow the setup steps shared in chat, then add your project configuration in <strong>firebase-config.js</strong>.</p><p class="auth-footnote">Your existing app remains available until Firebase is configured. No fake login is enabled.</p><button class="primary-btn auth-submit" id="dismissSetup" type="button">Continue using current app</button></div>`;
  $("dismissSetup").addEventListener("click",()=>gate.hidden=true);
  accountButton.hidden=false;
  accountButton.textContent="Settings";
  accountButton.onclick=()=>showSettings();
}else{
  document.body.classList.add("auth-locked");
  gate.hidden=false;
  try{
    const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app);
    onAuthStateChanged(auth,async user=>{
      currentUser=user;
      if(user){
        try{
          await loadUserData(user);
          gate.hidden=true;appShell.hidden=false;accountButton.hidden=false;accountButton.textContent="Settings";
          updateAccount(user);
          document.body.classList.remove("auth-locked");
        }catch(e){error("Cloud data load nahi hua. Firestore rules aur internet check karo.");console.error(e);}
      }else{
        appShell.hidden=true;gate.hidden=false;accountButton.hidden=true;
        document.body.classList.add("auth-locked");
      }
    });
  }catch(e){error("Firebase initialize nahi hua. firebase-config.js check karo.");console.error(e);}
}
if(isFirebaseConfigured) setMode("login");
