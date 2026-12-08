# EKAVRIT Eka AI Chat Setup

This guide connects the Eka chat screen to a Cloudflare Worker. The Gemini API key stays in Cloudflare and is never placed in the app.

## 1. Create a Gemini API key

1. Open https://aistudio.google.com/app/apikey.
2. Sign in with your Google account.
3. Choose Create API key.
4. Copy the key and keep it private. Do not paste it into GitHub or into the app files.

The Worker uses the Gemini Flash model gemini-3.8-flash. Model availability and free quotas can change. Check https://ai.google.dev/gemini-api/docs/pricing before relying on a free quota.

## 2. Create the Cloudflare Worker

1. Open https://dash.cloudflare.com/ and sign in.
2. Open Workers & Pages.
3. Choose Create application, then Create Worker.
4. Give it a name such as ekavrit-eka.
5. Open the Worker editor.
6. Open the repository file ai-worker.js and copy its complete contents.
7. Replace the starter Worker code in Cloudflare with the complete ai-worker.js contents.
8. Save and Deploy.
9. Copy the Worker URL. It looks like https://ekavrit-eka.YOUR-SUBDOMAIN.workers.dev.

## 3. Create a Workers KV namespace

1. In the Cloudflare dashboard, open Storage & databases, then Workers KV.
2. Choose Create namespace.
3. Name it EKAVRIT_EKA_DAILY and create it.
4. Open Workers & Pages, choose your ekavrit-eka Worker, then Settings.
5. Open Bindings and choose Add binding.
6. Select KV Namespace.
7. Set the variable name to AI_DAILY_KV and select the namespace you just created.
8. Save the binding and redeploy the Worker if Cloudflare asks.

The Worker uses this namespace to track each signed-in account's daily message count. Workers KV is eventually consistent, so simultaneous requests can briefly race around the 30-message limit. It is suitable for a basic free-plan limit, not strict quotas.

## 4. Add Worker secrets

In the Worker dashboard, open Settings, then Variables and Secrets. Add these as Secrets:

- GEMINI_API_KEY: paste the key from Google AI Studio.
- FIREBASE_WEB_API_KEY: copy the apiKey value from the app's firebase-config.js file.

Do not add either key to ai-chat.js, index.html, or any other app file.

Optional plain-text variable:

- GEMINI_MODEL = gemini-3.8-flash

The Worker defaults to this model if the variable is not set.

## 5. Add the Worker URL to the app

1. Open ai-chat.js in the GitHub repository.
2. Find the line beginning const AI_WORKER_URL =.
3. Replace the example URL with your actual Worker URL from step 2. Keep the quotation marks.
4. Save the file to the main branch. If you prefer not to edit code on your phone, send the Worker URL to the assistant and ask it to update this one line for you.

Example format only:
const AI_WORKER_URL = "https://ekavrit-eka.YOUR-SUBDOMAIN.workers.dev";

## 6. Publish the Firestore rules

1. Open https://console.firebase.google.com/ and choose the hkd-taskora project.
2. Open Firestore Database, then Rules.
3. Open the repository file firestore.rules.
4. Copy the complete file and paste it into the Firebase Rules editor.
5. Choose Publish.

The new users/{userId}/aiChats/{chatId} rule lets a signed-in user access only their own AI chat documents. Keep the existing rules for the rest of the app.

## 7. Rebuild the Android APK

1. Open https://github.com/ekavrit/ekavrit.github.io/actions.
2. Open the latest Android APK build started by the main branch update.
3. Wait until the run shows a green check mark.
4. Open the run, scroll to Artifacts, and download the APK.
5. Install the new APK on your phone and allow microphone permission when Android asks.

The app uses the Capacitor 6 speech-recognition plugin in the APK and the browser Web Speech API where available. If a device does not support voice recognition, the microphone button stays hidden. Text chat remains available.

## 8. Important setup notes

- The chat sends only the latest 10 messages to the Worker.
- The Worker checks the Firebase ID token before calling Gemini.
- Each new user message is limited to 1,000 characters.
- The daily limit is 30 messages per Firebase account, using the UTC calendar day.
- The first-chat privacy notice is remembered on the device where it was accepted.
- Google states that Gemini API data on the free tier may be used to improve its products. Review Google's current data-use terms before launching to students, and never encourage students to share personal information.
- The Worker allows only https://ekavrit.github.io, capacitor://localhost, https://localhost, and http://localhost origins.
- Gemini free-tier availability, model names, and request quotas can change. Review Google's current pricing and limits.

## 9. Test checklist

- [ ] A logged-out user sees Please log in to chat and a Login button.
- [ ] A logged-in user can ask Eka a question and gets a friendly answer.
- [ ] Chat history is still there after reopening the app and after signing in on another device.
- [ ] After 30 messages in one UTC day, the daily-limit message appears.
- [ ] Voice input works in the Android APK after microphone permission is granted.
- [ ] The chat screen follows every theme in Profile.
- [ ] The privacy notice appears before the first chat and stays dismissed after I understand is tapped.
