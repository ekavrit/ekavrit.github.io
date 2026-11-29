TASKORA — HKD Taskora
=====================

यह एक mobile-friendly student productivity web app / PWA है।

FEATURES
- To-do list: add, complete, delete, clear completed
- Daily tracker: 9 goals, progress percentage, daily auto-reset
- Study planner: add timed study sessions and mark complete
- Calculator: basic arithmetic, percentage, clear and delete
- Dark / light theme switch
- Data is stored in this browser on this device (localStorage)
- PWA manifest + service worker for install/offline caching

PHONE SE GITHUB PAGES PAR FREE PUBLISH KAISE KAREIN
1. Phone ke Chrome me https://github.com kholen.
2. Free account banayein / sign in karein.
3. GitHub par + (top/right) → New repository.
4. Repository name: taskora (ya taskora-app). Public select karein.
5. Create repository dabayein.
6. Repository ke andar Add file → Upload files.
7. Is ZIP ko pehle phone me extract karein. ZIP ke andar ki files (index.html, styles.css,
   app.js, manifest.webmanifest, sw.js, icon.svg, README-HI.txt) upload karein.
   Dhyan: index.html repository ke root me honi chahiye, kisi extra folder ke andar nahi.
8. Commit changes dabayein.
9. Repository me Settings → Pages kholen.
10. Build and deployment / Source me "Deploy from a branch" select karein.
11. Branch: main; Folder: /(root); Save.
12. Thodi der baad Pages screen par website URL dikhega:
    https://YOUR-USERNAME.github.io/taskora/
    (YOUR-USERNAME ki jagah apna GitHub username hoga.)
13. URL ko Chrome me kholen. Menu (⋮) → Add to Home screen / Install app.

IMPORTANT
- GitHub Pages par HTTPS milta hai; PWA install/service worker ke liye HTTPS zaroori hai.
- Website ka public URL koi bhi dekh sakta hai. Is app me login/account system nahi hai.
- Tasks, tracker aur plans filhaal usi phone/browser me save hote hain. Browser data clear
  karne ya doosre phone par jaane se data sync nahi hoga.
- Daily tracker date change par next visit/reload ke samay reset hota hai.
- Play Store par publish karna is GitHub Pages setup se alag hai aur developer account/
  publishing requirements hoti hain.

CUSTOMIZE
- Daily goals badalne ke liye app.js me DEFAULT_GOALS array edit karein.
- App ka visible brand name "Taskora" hai; footer me "HKD Taskora" credit diya hai.


Aesthetic refresh: default theme is soft cream/pink/lavender. Theme toggle switches to a matching plum-dark theme.
