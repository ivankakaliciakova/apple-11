# Pocket Book

A pretend laptop for iPhone running **Lumen OS**, a made-up desktop system with a menu bar, a magnifying dock and liquid glass. Move between 7 versions, from 26 Lagoon back to 1, run pretend viruses, and see your phone's real battery percentage in the menu bar.

The system, its icons, wallpapers and sounds are original to this game. It is not made by or connected with Apple or Microsoft. The viruses are animations inside the game and cannot affect your phone.

## Update the app from a Mac

```
cd ~/apple-11 && git pull
cp docs/icon.png ios/App/Assets.xcassets/AppIcon.appiconset/icon.png
plutil -replace CFBundleDisplayName -string "Pocket Book" ios/App/Info.plist
open ios/PocketPC.xcodeproj
```

Then press ▶ in Xcode. Do not run `xcodegen` again: it would clear your signing settings.

## Install the iPhone app from a Windows PC (live battery)

1. On GitHub, open **Actions > Build iPhone app**, pick the newest green run, and download **PocketPC11** at the bottom. Unzip it to get `PocketPC11.ipa`.
2. Install [Sideloadly](https://sideloadly.io) on the PC and plug in the iPhone.
3. Drag the `.ipa` into Sideloadly, enter an Apple ID, and press Start.
4. On the iPhone, trust the Apple ID in **Settings > General > VPN & Device Management**, and turn on **Settings > Privacy & Security > Developer Mode**.

With a free Apple ID the app stops opening after 7 days. Repeat step 3 to renew it.

## Play in Safari (no install)

1. In this repository, open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/docs`.
2. Open the address it gives you on the iPhone, then **Share > Add to Home Screen**.

Safari does not let web pages read the battery, so the menu bar shows `--%`. To send the real number, make a Shortcut: **Get Battery Level**, then **Open URLs** with `https://YOUR-ADDRESS/?battery=` followed by the Battery Level variable.

## Controls

- Tap to select, tap again to open. Hold to right-click.
- Slide along the dock to magnify it, and lift to open. Hold a dock icon for its menu.
- The drop menu (top left) has Activity, Software Update, Restart and Shut Down.
- Stop a virus in Activity, or scan with Guardian. MEMZ must be scanned.

## Code

`docs/` is the whole game (plain HTML, CSS and JavaScript). `ios/` is a small Swift app that shows it and supplies the battery level.
