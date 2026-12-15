# Mobile workspace

The Capacitor shell uses a packaged copy of the independent web client. The build sets localOnly in the generated copy. Guided chat, notes, exercises, tracking, demo and theme switching are available locally. The server Library and generative providers are unavailable in this offline build. Browser speech support depends on the device. Do not enter real sensitive data in a prototype.

Run in this mobile directory with Node.js 24. On the initial checkout, choose the platform appropriate for the machine.

~~~sh
npm ci
node prepare.mjs
npx cap add android
npx cap sync android
npx cap open android
~~~

Android requires a compatible Android Studio, JDK and SDK. The local Windows check generated and synchronized the Android project. No APK or emulator session was verified.

On macOS with Xcode, install dependencies and prepare the web copy as above. Then run the following.

~~~sh
npx cap add ios
npx cap sync ios
npx cap open ios
~~~

Windows copied the iOS web files but denied creation of a dependency symlink. Complete synchronization and signing on macOS. On subsequent builds run prepare.mjs and sync again without repeating add. Generated native projects and www are ignored. Choose your own reverse-domain identifier before store distribution. Replace default native launch icons and test safe areas, local persistence and permissions on real devices before release. The in-app graphics live in [web](../web/).

[Capacitor setup reference](https://capacitorjs.com/docs/getting-started)
