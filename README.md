# Pocket PC 11

A Windows 11 game for iPhone. Upgrade or downgrade through 12 versions, from Windows 11 back to Windows 1.0, run pretend viruses, and see your phone's real battery percentage in the taskbar.

This is a fan-made parody. It is not made by or connected with Microsoft. The viruses are animations inside the game and cannot affect your phone.

## Install the iPhone app from a Windows PC (live battery)

1. On GitHub, open **Actions > Build iPhone app**, pick the newest green run, and download **PocketPC11** at the bottom. Unzip it to get `PocketPC11.ipa`.
2. Install [Sideloadly](https://sideloadly.io) on the PC and plug in the iPhone.
3. Drag the `.ipa` into Sideloadly, enter an Apple ID, and press Start.
4. On the iPhone, trust the Apple ID in **Settings > General > VPN & Device Management**, and turn on **Settings > Privacy & Security > Developer Mode**.

With a free Apple ID the app stops opening after 7 days. Repeat step 3 to renew it.

## Play in Safari (no install)

1. In this repository, open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/docs`.
2. Open the address it gives you on the iPhone, then **Share > Add to Home Screen**.

Safari does not let web pages read the battery, so the taskbar shows `--%`. To send the real number, make a Shortcut: **Get Battery Level**, then **Open URLs** with `https://YOUR-ADDRESS/?battery=` followed by the Battery Level variable.

## Controls

- Tap to select, tap again to open. Hold to right-click.
- Hold the Start button for Task Manager and Terminal.
- Change version in **Windows Update**.
- Stop a virus in Task Manager, or scan with Windows Security. MEMZ must be scanned.

## Code

`docs/` is the whole game (plain HTML, CSS and JavaScript). `ios/` is a small Swift app that shows it and supplies the battery level.
