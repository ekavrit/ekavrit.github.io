/* Load the bundled Capacitor back-navigation module only inside the native Android app.
   GitHub Pages and non-Android browsers skip the APK-only bundle to avoid 404 errors. */
(() => {
  const cap = window.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform() || cap.getPlatform?.() !== "android") return;
  const src = "./taskora-navigation.bundle.js";
  if (document.readyState === "loading") {
    document.write('<script src="' + src + '"><\/script>');
    return;
  }
  const script = document.createElement("script");
  script.src = src;
  script.async = false;
  script.onerror = () => console.error("Taskora native navigation module could not load.");
  if (document.currentScript) {
    document.currentScript.after(script);
  } else {
    (document.body || document.head || document.documentElement)?.appendChild(script);
  }
})();
