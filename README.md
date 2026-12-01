# Cozy Weather

A calm Windows desktop overlay for soft snow, window rain, ambient glow and subtle stylized light reflections. Built with Node.js and Electron — no Python.

## Features

- Transparent, click-through weather overlay above your apps.
- Separate, modern settings HUD with Overview, Weather, Appearance and System pages.
- Soft Snow, Window Rain, Snow + Rain, Ambient Glow and Off.
- Four color moods: Midnight Blue, Warm Candle, Frosted Silver and Misty Lavender.
- Sliders for density, speed, flake size, wind, glow and reflection strength.
- Reduced-motion option, Windows startup option and system-tray controls.
- Separate overlay window on every connected monitor, with independent per-monitor profiles.
- Depth-layered crystal snow, glass fog and droplet details for the window-rain mood.
- Soft aurora curtains, twinkling stars and automatic local-time day/night ambience.
- Animated live preview in the settings HUD.
- Save and load named presets locally.
- Optional FPS counter and a performance mode with fewer particles, capped refresh rate and lower canvas resolution.
- Optional fireflies, occasional shooting stars and drifting cloud veils with volumetric shading, soft rim light and parallax depth.
- Refined atmosphere rendering with glowing crystal snow, luminous rain trails, pearly glass droplets, layered aurora curtains, brighter meteor trails, seasonal petals/leaves and subtle ripple reflections.
- Automatically shifting sky colors for dawn, daylight, sunset and night.
- Adjustable parallax depth for layered particle movement.
- Seasonal particles (spring petals, summer glow motes, autumn leaves and winter sparkles) with Spring Garden, Summer Dusk, Autumn Glow and Winter Cabin quick looks.
- Smoother transitions, glass-like panels, subtle hover feedback and a reduced-motion mode.
- Saves settings locally in your Windows user profile.
- No screen recording, screenshots, telemetry or network access at runtime.

## Requirements

- Windows 10 or Windows 11 (64-bit)
- Node.js 24 LTS or later, including npm

## Run from source

1. Install Node.js from https://nodejs.org/
2. Download or clone this repository.
3. Open a terminal in the project folder.
4. Run:

   ```powershell
   npm install
   npm start
   ```

The settings window opens and Cozy Weather places a transparent overlay on each connected monitor. Close the settings window to send it to the system tray; use the tray menu to reopen or quit the app.

## Build a Windows installer

Run:

```powershell
npm install
npm run dist:win
```

The NSIS installer is written to the `dist` directory.

There is also a `BUILD_WINDOWS_INSTALLER.bat` helper.

## Notes

- The reflection effect is an atmospheric, stylized light shimmer near the bottom of the display. Window moisture and droplets are decorative canvas effects; the app does not capture or modify desktop pixels. It does not mirror or capture screen contents.
- The overlay intentionally ignores mouse input, so normal windows remain clickable.
- Full-screen exclusive applications may suppress always-on-top overlays depending on the app and Windows graphics mode.
- Windows startup is opt-in and can be changed on the System page.

## Project structure

- `src/main.js` — Electron main process, display handling, tray and settings persistence.
- `src/preload.js` — safe IPC bridge for the settings window.
- `src/ui/` — settings HUD.
- `src/overlay/` — transparent weather canvas overlay.
- `.github/workflows/build-windows.yml` — builds a Windows installer in GitHub Actions.
