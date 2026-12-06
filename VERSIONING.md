# Novexa versioning and account-data continuity

## Version number policy

Novexa uses MAJOR.MINOR.PATCH version numbers.

- Small fixes, visual polish, and bug fixes: increase PATCH only.
  - Examples: 1.4.0 -> 1.4.1 -> 1.4.2
  - After a major release: 1.5.0 -> 1.5.1 -> 1.5.2
- A substantial feature release or major product update: increase MINOR and reset PATCH to zero.
  - Examples: 1.4.2 -> 1.5.0 -> 1.6.0
- Keep MAJOR at 1 unless a future breaking product generation justifies changing it.

For every published release, keep these values identical:
1. package.json version
2. force-update.js CURRENT_VERSION
3. latest-version.json minimumVersion

The Android build workflow validates this consistency. Setting minimumVersion to the release version means every older app version is asked to update. Do not raise minimumVersion until the new website and APK are actually published and verified.

## Account data continuity

App updates must not clear app storage or change the Firebase project or Android application ID. Keep Android application ID `com.hkd.taskora` and Firebase user UID paths stable.

Signed-in app data is stored under each Firebase user's private `appData` document and merged with local data on login. The merge preserves task, timetable session, note, streak/reward, tracker, and supported screen data collections. Alarms are stored separately in the same user's private `alarms` document. Community messages are stored in the shared `communityMessages` collection and are not part of the app-version migration.

Users should sign in with the same Firebase account (same Google account or same email/password account) after updating. A Gmail address alone is not enough if it has been registered as a separate Firebase account/UID through a different sign-in provider.

Never instruct users to uninstall the existing app or clear app storage when installing an update over it. Keep the same signing key and application ID for Android in-place updates.

## Forced-update limitation

The installed APK must already contain a version checker to display a forced-update screen. A server-side setting cannot add new checker code to an older APK that never included it. Version checks also need a working network connection at least once; the current checker caches the minimum required version after a successful fetch so it can continue enforcing that policy while offline on later launches.
