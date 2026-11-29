// Firebase web app configuration.
// Replace every placeholder with the values from Firebase Console → Project settings → Your apps.
// These values identify your Firebase project; never put service-account private keys here.
export const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  appId: "YOUR_FIREBASE_APP_ID"
};
export const isFirebaseConfigured = !Object.values(firebaseConfig).some(v => String(v).includes("YOUR_"));
