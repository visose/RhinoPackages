---
layout: ../../layouts/Guide.astro
title: How to install Rhino and Grasshopper plugins
description: Install a plugin, check that it loaded and fix links that open the wrong Rhino.
order: 1
icon: packages
---

Rhino and Grasshopper use the same **Package Manager**. Start with the package name, which can differ from the command or component you want to use.

## Install from this site

1. [Find the package](/) and check your Rhino version and operating system under **Compatibility & downloads**.
2. Select **Install in Rhino** and allow your browser to open Rhino. On a phone, use **Share** to send the link to your computer.
3. In Package Manager, check the version and select **Install**. Restart Rhino if prompted.

## Did it load?

A plugin can add commands or components without adding a toolbar. Try the one you installed:

- **Rhino:** For [RhinoPolyhedra](/packages/RhinoPolyhedra/), run `_Polyhedron`. You should see a dialog where you can choose a shape.
- **Grasshopper:** For [Hops](/packages/Hops/), open **Params → Util** and drag the **Hops** component onto the canvas.

## Wrong Rhino version or nothing happens?

Open the Rhino version you want and run `_PackageManager`. On the **Online** tab, search for the package name, such as `RhinoPolyhedra`, not `Polyhedron`. Select a version and click **Install**.

If a component is still missing, check **Installed** in that same Rhino version. Compare the package and version with the ones the definition’s author used. You may need [an older release](/guides/older-versions/).

[McNeel’s Package Manager documentation](https://docs.mcneel.com/rhino/8/help/en-us/commands/packagemanager.htm)
