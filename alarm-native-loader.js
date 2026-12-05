/* Load the bundled Capacitor alarm module only inside the native Android app.
   GitHub Pages and ordinary browsers keep using the Web Audio fallback. */
(() => {
  const cap = window.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform() || cap.getPlatform?.() !== "android") return;
  const script = document.createElement("script");
  script.src = "./alarm-native.bundle.js";
  script.async = false;
  script.onerror = () => console.error("Taskora native alarm module could not load.");
  document.currentScript?.after(script);
})();
