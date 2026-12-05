import { FirebaseAuthentication } from "@capacitor-firebase/authentication";

export async function signInWithGoogleNative() {
  // Clear the plugin's cached native Google session so Android shows account chooser.
  try {
    await FirebaseAuthentication.signOut();
  } catch (error) {
    // First sign-in may have no native session; continue to the chooser.
    console.debug("No previous native Google session to clear:", error);
  }
  return FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
}