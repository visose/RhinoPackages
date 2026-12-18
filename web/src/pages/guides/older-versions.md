---
layout: ../../layouts/Guide.astro
title: How to install an older plugin version
description: Match the plugin version used in a tutorial or a shared Grasshopper definition.
order: 3
icon: clock
---

If you just need a build for an older Rhino, start with **Compatibility & downloads**. It already lists the recommended release for each setup. Use **Version history** when you need a specific plugin version.

## Match a shared definition

Suppose a colleague used **EleFront 5.4.0** and you have **5.4.1**. Note your current version so you can switch back, then test with a copy of the definition.

1. Open [EleFront 5.4.0 in Version history](/packages/EleFront/#version-5.4.0). The link **Windows & macOS · Rhino 7.8** describes the file, not the EleFront version.
2. Run `_PackageManager` in the Rhino version you use for the project. On the **Online** tab, search for `EleFront`.
3. Choose **5.4.0** in the version list and select **Install**.
4. Restart Rhino. Check **Installed** for **5.4.0** before opening your copy. Rhino can update plugins automatically, so check again if the problem returns.

## Why isn’t the release listed?

Check the [Rhino and platform tags](/guides/compatibility/) first. If the author used a beta, include pre-releases in Package Manager.

If the file matches your setup, select its platform link in **Version history** and [install the .yak file manually](/guides/yak-files/). If the release isn’t there either, ask the publisher for that build.
