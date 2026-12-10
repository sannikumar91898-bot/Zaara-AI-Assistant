# Zaara — Capacitor / Android setup (SANNI's computer)

The app shell is ready in code. **Nothing below runs on this machine** —
there is no Android Studio here, so no APK/AAB was built and nothing was
published. Do these steps on your own computer (Windows or Mac).

## What is already done

- `capacitor.config.ts` — live-URL method: the app opens
  `https://zaara-your-smart-personal-ai-assist.vercel.app/chat` inside the
  native shell. No static export (chat needs the live `/api/chat` server).
- `@capacitor/core`, `@capacitor/android`, `@capacitor/haptics`,
  `@capacitor/status-bar`, `@capacitor/splash-screen` installed;
  `@capacitor/cli` installed as a dev tool.
- `lib/haptics.ts` — safe haptics helper (does nothing on the web, buzzes
  only inside the native app).

## 1. Install the tools

1. Install **Node.js 20 or newer** (LTS) from nodejs.org — check with
   `node -v` in a terminal.
2. Install **Android Studio** from developer.android.com/studio (the big
   download, ~1 GB). During first setup, let it install the **Android SDK**,
   **SDK Platform (API 35)** and **Android SDK Build-Tools**. Accept the
   licences when it asks.
3. In Android Studio → **Settings → Languages & Frameworks → Android SDK →
   SDK Tools**, tick **Android SDK Command-line Tools** and apply.
4. Set the environment variable `ANDROID_HOME` to your SDK folder
   (Windows: `C:\Users\<you>\AppData\Local\Android\Sdk`;
   Mac: `~/Library/Android/sdk`). Restart the terminal after setting it.

## 2. Add the Android project (in this repo folder)

```bash
cd zaara
npm install
npx cap add android
```

This creates the `android/` folder. **Keep Kotlin as the default language**
when it asks — do not switch to Java.

## 3. Microphone permission (voice chat)

Voice input needs the mic. After `npx cap add android`, open
`android/app/src/main/AndroidManifest.xml` and check this line is inside
`<manifest>` (Capacitor adds it, but verify — without it the mic silently
fails):

```xml
<uses-permission android:name="android.permission.RECORD_AUDIO" />
```

The WebView also needs a runtime permission grant for the mic. In
`android/app/src/main/java/in/gitatalk/zaara/MainActivity.java`, the
`WebView.onPermissionRequest` handler must grant audio capture — the
standard Capacitor pattern is:

```java
webView.setWebChromeClient(new WebChromeClient() {
  @Override
  public void onPermissionRequest(PermissionRequest request) {
    request.grant(request.getResources());
  }
});
```

(Capacitor's own `Bridge` already wires a WebChromeClient; if voice works
in your first test, leave it alone — only add this if the mic is denied
inside the app while it works in Chrome.)

## 4. First test — debug APK on your own phone (sideload)

```bash
npx cap sync android
```

Then open the `android/` folder in Android Studio, plug your phone in with
**USB debugging ON** (Settings → Developer options), press **Run ▶**.
Or build a debug APK from the terminal:

```bash
cd android && ./gradlew assembleDebug
```

The APK is at `android/app/build/outputs/apk/debug/app-debug.apk` — copy it
to your phone and install it (allow "Install unknown apps" for your file
manager). This is a **test build only** — it is not the Play Store build.

Test on the phone: chat opens, a reply streams in, voice mic works,
back button works, keyboard does not hide the input bar.

## 5. Play Store (only when the app is tested and ready)

1. Create a **Google Play Developer account** — one-time **$25** fee.
   Google reviews every app; **nobody can guarantee 100% approval** —
   a rejection usually means fixing the store listing (privacy policy,
   screenshots, description) and resubmitting.
2. In Android Studio: **Build → Generate Signed App Bundle / APK** →
   **Android App Bundle (.aab)**. Create a new **upload keystore** and
   **keep its password and file safe — losing it means you can never
   update the app**.
3. Upload the `.aab` in **Play Console → Production → Create new release**,
   fill the store listing (needs a **privacy policy URL** — the site's
   `/privacy` page, or a hosted copy), screenshots, and submit for review.

## If something fails

- `ANDROID_HOME is not set` → step 1.4 above; restart the terminal.
- `SDK license not accepted` → in Android Studio, SDK Manager → accept
  licences, or run `yes | sdkmanager --licenses`.
- Gradle download slow/failing → check internet/VPN; Gradle needs to
  download ~200 MB the first time.
- App opens but chat says offline → the Vercel site itself must be up;
  open the same URL in Chrome on the phone first.

No credentials, keys or secrets are in this repo or in this document —
the app uses the public site URL only.
