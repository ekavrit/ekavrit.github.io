// Firebase web app configuration.
// These public web configuration values identify the Firebase project.
// Never put service-account private keys or passwords in this file.
export const firebaseConfig = {
  apiKey: "AIzaSyDLQknq25ty33DUSyCBay7bVV1s2KHf9qE",
  authDomain: "hkd-taskora.firebaseapp.com",
  projectId: "hkd-taskora",
  appId: "1:343263521477:web:ed6f302f7f242d7d8adeac"
};
export const isFirebaseConfigured = !Object.values(firebaseConfig).some(v => String(v).includes("YOUR_"));
