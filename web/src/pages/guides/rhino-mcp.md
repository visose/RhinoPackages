---
layout: ../../layouts/Guide.astro
title: Which Rhino MCP plugin should I install?
description: Choose between McNeel’s Rhino MCP Platform, rhino-mcp and rhinomcp, then connect your AI client to Rhino.
order: 5
icon: device
packages: [Rhino-MCP-Platform, rhino-mcp, rhinomcp]
---

If you’re following McNeel’s instructions, install [Rhino-MCP-Platform](/packages/Rhino-MCP-Platform/). **rhino-mcp** and **rhinomcp** are separate projects, not shorter names for the same plugin.

The Model Context Protocol (MCP) lets an AI client use tools in Rhino. The client and Rhino need matching software. Check which project your instructions link to before opening `_PackageManager`.

## McNeel: Rhino-MCP-Platform

For **Rhino 8 with Claude Desktop**, install [Rhino-MCP-Platform](/packages/Rhino-MCP-Platform/), restart Rhino and run `MCPStart`. Install [McNeel’s desktop connector](https://mcneel.github.io/RhinoAI/docs/getting-started/connector/) in Claude Desktop.

Using Claude Code instead? Run `MCPConnect` in Rhino and follow [McNeel’s Claude Code instructions](https://mcneel.github.io/RhinoAI/docs/getting-started/cc-plugin/).

## EaseHee: rhino-mcp

If the instructions mention `rhino3dm-mcp`, use [rhino-mcp](/packages/rhino-mcp/) for access to a running Rhino or Grasshopper session. The plugin is a bridge to a separate server. Follow the [server setup](https://github.com/EaseHee/rhino-mcp/blob/main/docs/en/installation.md), then run `_McpInstall` in Rhino to configure your client.

## Jessen Chen: rhinomcp

If the instructions use `uvx rhinomcp@latest`, install [rhinomcp](/packages/rhinomcp/) without the hyphen. Restart Rhino, [connect your client](https://github.com/jingcheng-chen/rhinomcp#quick-start) and run `mcpstart` once per Rhino session. Use `mcpstatus` to check the connection.

## Check the connection

Open a new model, draw one box and ask your client to list the objects in the current Rhino document. If it can’t see the box, check that the plugin loaded in the right Rhino session and that the client is using the matching connector. You don’t need all three plugins.
