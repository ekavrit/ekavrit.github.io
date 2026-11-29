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


FIREBASE LOGIN + CLOUD SYNC SETUP (one-time)
=============================================
Login/Google sign-in aur Firestore sync ka frontend code cloud-auth.js mein hai.
Firebase project ke bina authentication activate nahi hoga.

1. https://console.firebase.google.com/ par Google account se project create karo.
2. Project settings → General → Your apps → Web app add karo. Firebase config copy karo.
3. Repository ki firebase-config.js file mein YOUR_FIREBASE_API_KEY, YOUR_PROJECT_ID
   aur YOUR_FIREBASE_APP_ID ko apne project ke actual values se replace karo.
   Firebase web config browser mein visible hoti hai; service-account private key kabhi mat daalna.
4. Firebase Console → Authentication → Get started → Sign-in method:
   Email/Password enable karo aur Google provider enable karo.
5. Authentication → Settings → Authorized domains mein himanshukd1236.github.io add karo.
6. Firestore Database → Create database. Production mode choose karo.
7. Firestore Rules section mein repository ki firestore.rules file ka content publish karo.
8. GitHub Pages par changes deploy hone ke baad app ko reload karo. Sign up ya Google sign-in karo.
9. Pehli baar sign-in par app poochega ki is device ka existing data cloud mein copy karna hai ya nahi.

SECURITY NOTES
- Firestore rules har signed-in user ko sirf users/{their UID}/private ke andar data read/write karne deti hain.
- Firebase web config secret nahi hoti; Firestore Security Rules aur Authentication access ko protect karte hain.
- API keys ko API restrictions ke saath configure karna achha practice hai.
- Abhi account deletion ka self-service flow publish nahi hua hai; Play Store release se pehle ise add karna zaroori hai.
- Google sign-in ke liye Firebase Console mein Google provider aur authorized domain dono enable hone chahiye.
