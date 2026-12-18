---
layout: ../../layouts/Guide.astro
title: How Rhino plugin compatibility works
description: Read a .yak filename and see why Rhino 9 might offer a plugin built for Rhino 8.
order: 4
icon: target
---

Rhino’s Package Manager can offer a plugin built for an earlier Rhino version. That tells you which file you can install, not whether the publisher tested it on your setup.

## Read a real filename

[Robots 2.4.6](/packages/Robots/#version-2.4.6) has one file: `Robots-2.4.6-rh8_21-any.yak`.

- `2.4.6` is the version of Robots.
- `rh8_21` targets Rhino 8, starting at service release 21.
- `any` means Windows and macOS. It doesn’t mean every Rhino version.

## Which Rhino versions qualify?

**Rhino 8.20:** Too early for this file. [Robots 2.1.0](/packages/Robots/#version-2.1.0) has a build tagged `rh8_0` that qualifies instead.

<span class="compatibility" data-icon="8" aria-hidden="true"></span> **Rhino 8.21 and later 8.x releases:** Targeted. The filled icon means the file names Rhino 8 explicitly.

<span class="compatibility" data-icon="inferred-9" aria-hidden="true"></span> **Rhino 9.0 and later 9.x releases:** Inferred. The outline means the file doesn’t name Rhino 9. The service release minimum applies only to Rhino 8, so you don’t need Rhino 9.21.

## What does “Targeted only” change?

Compare [all matches for Rhino 9](/?rhino=9) with [packages targeting Rhino 9](/rhino-9/). **Targeted only** excludes matches based solely on earlier or universal builds. It doesn’t change what Rhino offers to install.

See [McNeel’s distribution tags](https://developer.rhino3d.com/en/guides/yak/the-anatomy-of-a-package/) and [why Package Manager accepts earlier builds](https://discourse.mcneel.com/t/package-manager-not-respecting-distribution-tag/201604/6).
