const CACHE="novexa-cache-v78";
const ASSETS=["./","./index.html","./calculator-tool.html","./styles.css","./redesign.css","./redesign.js","./more-upgrades.js","./more-upgrades.css","./taskora-screens.js","./taskora-screens.css","./roller-picker.css","./roller-picker.js","./watch-redesign.js","./watch-redesign.css","./theme-system.js","./theme-system.css","./unified-theme.css","./home-glass.css","./community.css","./community.js","./watcher-login.css","./watcher-login.js","./profile-hybrid.css","./profile-hybrid.js","./timetable-flow.css","./timetable-flow.js","./todo-bento.css","./todo-bento.js","./more-bento.css","./more-bento.js","./notes-studio.css","./notes-studio.js","./calculator-bento.css","./calculator-bento.js","./more-extras.css","./more-extras.js","./play-zone.css","./play-zone.js","./auth-gate.css","./curved-notch-nav.css","./taskora-nav-glide.js","./alarm-native-loader.js","./app.js","./cloud-auth.js","./firebase-config.js","./ai-chat.js","./ai-chat.css","./manifest.webmanifest","./icon.svg","./New%20Project%20%5B5DCD463%5D.png","./assets/notes/class10-maths-slides.json","./assets/notes/class10-maths-premium-slide-deck.html"];

self.addEventListener("install",event=>{
  event.waitUntil(
    caches.open(CACHE)
      .then(cache=>cache.addAll(ASSETS))
      .then(()=>self.skipWaiting())
  );
});

self.addEventListener("activate",event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith("novexa-cache-")&&key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET"||new URL(request.url).origin!==self.location.origin||/\.mp3$/i.test(new URL(request.url).pathname))return;

  event.respondWith(
    fetch(request,{cache:"no-store"})
      .then(response=>{
        if(response&&response.ok){
          const copy=response.clone();
          caches.open(CACHE).then(cache=>cache.put(request,copy));
        }
        return response;
      })
      .catch(()=>caches.match(request).then(cached=>cached||(
        request.mode==="navigate"?caches.match("./index.html"):undefined
      )))
  );
});