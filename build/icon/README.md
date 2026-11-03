# OpenDraw icon

The vector master is `icon.svg`: an open hexagonal O with a cyan drawing stroke on a navy tile. All artwork is original project artwork and is covered by the root MIT license. No fonts, external images or research structures are embedded.

From the repository root, with the documented Playwright dependency and Microsoft Edge installed:

```text
node build/icon/render_icon.cjs
```

This regenerates transparent PNGs at 16, 20, 24, 32, 40, 48, 64, 128, 256, 512 and 1024 pixels; `build/appicon.png`; and `build/appicon.ico` with nine frames. To verify without overwriting assets, use `--out <isolated directory>`.

After changing an icon, regenerate the Windows resource before compiling:

```text
cd tools/mkres
go run . -root ../.. -version 1.0.39.0
```

Resource ID 3, manifest, version and application identity are retained. Do not edit third-party Wails template icons; they are not the OpenDraw application icon.
