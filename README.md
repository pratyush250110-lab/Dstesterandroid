# DS Tester Android

A landscape Android Nintendo DS player built from the DS Player interface and EmulatorJS / DeSmuME.

## Features
- Native Android app shell with immersive landscape WebView.
- Import multiple `.nds` files using Android's file picker.
- Keep imported games in an on-device IndexedDB library.
- Touchscreen controls, dual-screen layout, save/load state, fast-forward and volume.
- Dark, AMOLED, light, Nintendo-inspired and Liquid Glass interface themes.
- Custom accent/button colors, custom game-library background, and animated UI transitions.
- Optional Low UI Effects mode to reduce blur, shadows and animations on slower devices.
- Experimental Prism UI beta with a glass-like overlay style; disabled by default and removable in a future release.
- EmulatorJS runtime is loaded from its official stable CDN; an internet connection is needed when the emulator runtime is first loaded. Game ROMs are selected from your own device and are not included.

## Build
Open this repository in Android Studio, or run `gradle assembleDebug` with JDK 17 and Gradle 8.7.

GitHub Actions builds a debug APK on every push to `main` and on manual workflow dispatch. Download `DS-Tester-Android-APK` from the workflow run's Artifacts section.

## Add games
Open the app, tap **Import games**, select one or more .nds files, and then select a title in **My Library**. Use only game files you own or are legally allowed to use.

## Credits
Emulation: [EmulatorJS](https://emulatorjs.org/) and the DeSmuME core. EmulatorJS is GPL-3.0; see its license and retain required notices when redistributing.
