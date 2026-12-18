---
layout: ../../layouts/Guide.astro
title: How to install a .yak file manually
description: Choose the right download for Windows or Mac and install it directly in Rhino.
order: 2
icon: layers
---

If you already have a `.yak` file from a publisher you trust, leave it intact. Rhino installs the package without you extracting or copying any files.

## Which file do I need?

Under **Compatibility & downloads**, select **.yak** beside your Rhino version and operating system. For example, [Hops 9.0.2](/packages/Hops/#version-9.0.2) has two files:

- **Windows**\
  `Hops-9.0.2-rh9_0-win.yak`
- **macOS**\
  `Hops-9.0.2-rh9_0-mac.yak`

Both files require Rhino 9. For Rhino 8, [Hops 0.17.2](/packages/Hops/#version-0.17.2) has a single file ending in `rh8_0-any.yak` for both platforms.

## Install the file

1. Open the Rhino version you want to use.
2. Drag the `.yak` file onto the Rhino window. Check the package name and version before confirming.
3. Restart Rhino and run `_PackageManager`. Check the version on the **Installed** tab.

## If drag and drop doesn't work

In Rhino’s command line, type `_-PackageManager _Install` followed by the full path in quotes. For example, if you saved the Windows file above in `C:\Temp`:

<pre><code>_-PackageManager _Install "C:\Temp\Hops-9.0.2-rh9_0-win.yak"</code></pre>

This [command also works on Rhino 7 for Mac](https://discourse.mcneel.com/t/rhino-for-mac-drag-drop-install-for-yak-files/164505/5), where drag and drop isn’t available. Use the path to a [build for your Rhino version](/guides/compatibility/).
