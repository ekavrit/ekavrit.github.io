const $ = (id) => document.getElementById(id);
const STORAGE = "taskora-v1";
const DEFAULT_GOALS = ["8 घंटे की नींद","3 PW lectures (जहाँ संभव हो)","Lecture 1 की DPP और questions","Lecture 2 की DPP और questions","Lecture 3 की DPP और questions","तीनों lectures के notes revision","Extra question practice","1.5–2 घंटे अपना free time","सभी meals और bath समय पर"];
const todayKey = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
let state = loadState();
function loadState(){try{const s=JSON.parse(localStorage.getItem(STORAGE));return s&&typeof s==="object"?s:{tasks:[],plans:[],tracker:{date:todayKey(),done:[]},theme:"light"};}catch{return {tasks:[],plans:[],tracker:{date:todayKey(),done:[]},theme:"light"};}}
function save(){localStorage.setItem(STORAGE,JSON.stringify(state));window.dispatchEvent(new CustomEvent("taskora-state-changed"));render();}
function ensureToday(){if(!state.tracker||state.tracker.date!==todayKey())state.tracker={date:todayKey(),done:[]};}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),1900);}
function showView(view){document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===view+"View"));document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.view===view));}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
$("todayDate").textContent=new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric"}).format(new Date());
$("todayLabel").textContent=new Intl.DateTimeFormat("en-IN",{weekday:"long"}).format(new Date()).toUpperCase();
function renderTasks(){
 const list=$("taskList"),quick=$("quickTasks");list.innerHTML="";quick.innerHTML="";
 const tasks=state.tasks||[];$("taskCount").textContent=`${tasks.length} task${tasks.length===1?"":"s"} · ${tasks.filter(t=>t.done).length} completed`;
 $("emptyTasks").hidden=tasks.length>0;
 tasks.forEach(t=>{const row=document.createElement("div");row.className="task-item"+(t.done?" done":"");row.innerHTML=`<input class="task-check" type="checkbox" ${t.done?"checked":""} aria-label="Complete task"><span class="task-text">${escapeHTML(t.text)}</span><button class="delete-btn" aria-label="Delete task">×</button>`;row.querySelector("input").addEventListener("change",e=>{t.done=e.target.checked;save();});row.querySelector("button").addEventListener("click",()=>{state.tasks=state.tasks.filter(x=>x.id!==t.id);save();});list.append(row);});
 const pending=tasks.filter(t=>!t.done).slice(0,4);if(!pending.length){quick.innerHTML='<p class="muted small">You are all caught up. Add a task when you are ready.</p>';}else pending.forEach(t=>{const row=document.createElement("div");row.className="quick-item";row.innerHTML=`<span>○</span><span>${escapeHTML(t.text)}</span>`;quick.append(row);});
 $("statTasks").textContent=`${tasks.filter(t=>t.done).length}/${tasks.length}`;
}
$("taskForm").addEventListener("submit",e=>{e.preventDefault();const text=$("taskInput").value.trim();if(!text)return;state.tasks.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),text,done:false});$("taskInput").value="";save();toast("Task added");});
$("clearDone").addEventListener("click",()=>{state.tasks=state.tasks.filter(t=>!t.done);save();toast("Completed tasks cleared");});
function renderTracker(){ensureToday();const done=state.tracker.done;const list=$("goalList");list.innerHTML="";DEFAULT_GOALS.forEach((goal,i)=>{const row=document.createElement("label");row.className="goal-item";row.innerHTML=`<input class="goal-check" type="checkbox" ${done.includes(i)?"checked":""}><span>${goal}</span>`;row.querySelector("input").addEventListener("change",e=>{if(e.target.checked){if(!done.includes(i))done.push(i);}else state.tracker.done=done.filter(x=>x!==i);save();});list.append(row);});const count=done.length,pct=Math.round(count/DEFAULT_GOALS.length*100);$("trackerCount").textContent=`${count}/${DEFAULT_GOALS.length} completed`;$("trackerPercent").textContent=pct+"%";$("trackerProgressBar").style.width=pct+"%";$("dashProgressBar").style.width=pct+"%";$("dashProgress").textContent=pct+"%";$("dashGoalCount").textContent=`${count} of ${DEFAULT_GOALS.length} completed`;$("statGoals").textContent=`${count}/${DEFAULT_GOALS.length}`;}
$("resetTracker").addEventListener("click",()=>{if(confirm("Reset today's checklist?")){state.tracker={date:todayKey(),done:[]};save();toast("Today's tracker reset");}});
function renderPlans(){const list=$("planList");list.innerHTML="";$("emptyPlans").hidden=(state.plans||[]).length>0;$("statPlans").textContent=state.plans.length;[...state.plans].sort((a,b)=>(a.time||"").localeCompare(b.time||"")).forEach(p=>{const row=document.createElement("div");row.className="plan-item"+(p.done?" done":"");row.innerHTML=`<input class="task-check" type="checkbox" ${p.done?"checked":""} aria-label="Mark session complete"><span class="plan-time">${p.time?escapeHTML(p.time):"Anytime"}</span><span class="plan-title">${escapeHTML(p.title)}</span><button class="delete-btn" aria-label="Delete plan">×</button>`;row.querySelector("input").addEventListener("change",e=>{p.done=e.target.checked;save();});row.querySelector("button").addEventListener("click",()=>{state.plans=state.plans.filter(x=>x.id!==p.id);save();});list.append(row);});}
$("planForm").addEventListener("submit",e=>{e.preventDefault();const title=$("planTitle").value.trim();if(!title)return;state.plans.push({id:String(Date.now()),title,time:$("planTime").value,done:false});$("planTitle").value="";$("planTime").value="";save();toast("Study session added");});
function render(){ensureToday();renderTasks();renderTracker();renderPlans();}
function setTheme(theme){state.theme=theme;const resolved=theme==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):theme;document.documentElement.dataset.theme=resolved;$("themeToggle").textContent=resolved==="dark"?"☀️":"🌙";$("themeToggle").title=resolved==="dark"?"Switch to light mode":"Switch to dark mode";localStorage.setItem(STORAGE,JSON.stringify(state));window.dispatchEvent(new CustomEvent("taskora-state-changed"));}
window.taskoraSetTheme=setTheme;
window.addEventListener("taskora-cloud-loaded",()=>{state=loadState();setTheme(state.theme||"light");render();});
$("themeToggle").addEventListener("click",()=>setTheme(state.theme==="dark"?"light":"dark"));
let calc="";function updateCalc(){ $("calcDisplay").textContent=calc||"0"; }
function calculate(){try{let expr=calc.replaceAll("×","*").replaceAll("÷","/").replace(/(\d+(?:\.\d+)?)%/g,"($1/100)");if(!/^[0-9+\-*/().\s]+$/.test(expr))throw Error();const result=Function('"use strict";return ('+expr+')')();if(!Number.isFinite(result))throw Error();$("calcExpression").textContent=calc+" =";calc=String(Number(result.toPrecision(12)));updateCalc();}catch{$("calcExpression").textContent="Invalid calculation";calc="";updateCalc();}}
document.querySelectorAll(".calc-key").forEach(b=>b.addEventListener("click",()=>{const k=b.dataset.key;if(k==="AC"){calc="";$("calcExpression").textContent="";}else if(k==="DEL"){calc=calc.slice(0,-1);}else if(k==="="){calculate();return;}else{if(calc.length>32)return;calc+=k;}updateCalc();}));

/* Built-in AI doubt solver. The public frontend URL is safe to expose; the API key stays in the Cloudflare Worker. */
const AI_API_URL = "https://YOUR-SUBDOMAIN.workers.dev";
let aiHistory = [];
function addChatBubble(role, text) {
  const bubble=document.createElement("div");
  bubble.className="chat-bubble "+role;
  bubble.textContent=text;
  $("aiMessages").append(bubble);
  $("aiMessages").scrollTop=$("aiMessages").scrollHeight;
}
async function sendAiQuestion(question) {
  const clean=String(question||"").trim();
  if(!clean) return;
  addChatBubble("user",clean);
  aiHistory.push({role:"user",content:clean});
  $("aiInput").value="";
  $("aiSend").disabled=true;
  $("aiSend").textContent="…";
  const pending=document.createElement("div");
  pending.className="chat-bubble assistant typing";
  pending.textContent="Thinking…";
  $("aiMessages").append(pending);
  $("aiMessages").scrollTop=$("aiMessages").scrollHeight;
  try {
    if(AI_API_URL.includes("YOUR-SUBDOMAIN")) throw new Error("AI backend abhi deploy nahi hua hai. Cloudflare Worker setup complete karna baaki hai.");
    const response=await fetch(AI_API_URL,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({messages:aiHistory.slice(-10)})
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error||"AI se response nahi mila. Thodi der baad try karo.");
    if(typeof data.reply!=="string"||!data.reply.trim()) throw new Error("AI ka response empty tha. Dobara try karo.");
    aiHistory.push({role:"assistant",content:data.reply});
    pending.remove();
    addChatBubble("assistant",data.reply);
  } catch(error) {
    pending.remove();
    addChatBubble("assistant","Sorry! "+(error.message||"Connection error.") );
  } finally {
    $("aiSend").disabled=false;
    $("aiSend").textContent="➤";
    $("aiInput").focus();
  }
}
$("aiForm").addEventListener("submit",e=>{e.preventDefault();sendAiQuestion($("aiInput").value);});
document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>sendAiQuestion(b.dataset.prompt)));
$("clearAiChat").addEventListener("click",()=>{aiHistory=[];$("aiMessages").innerHTML="";addChatBubble("assistant","New chat ready! Apna next doubt pucho. 😊");});

setTheme(state.theme||"dark");render();
let deferredPrompt=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("installBtn").hidden=false;});
$("installBtn").addEventListener("click",async()=>{if(!deferredPrompt){toast("Use browser menu → Add to Home screen");return;}deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("installBtn").hidden=true;});
if("serviceWorker" in navigator && location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
