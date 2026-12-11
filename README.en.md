# OpenDraw

[简体中文](README.md) · English | [1.0.42 · Windows x64](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.42) · [MIT license](LICENSE)

Draw chemical structures on Windows, generate Chinese and English names offline, inspect calculated properties, and embed editable structures in Word or PowerPoint.

| Edition | Download for Windows x64 |
| --- | --- |
| Desktop editor, offline naming and Office integration | [OpenDraw desktop](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.42/OpenDraw-1.0.42-windows-x64.zip) |
| Desktop editor plus the local MCP server and its portable Node.js runtime | [OpenDraw desktop + MCP](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.42/OpenDraw-1.0.42-mcp-windows-x64.zip) |

Extract the entire archive and run `OpenDraw.exe`. The desktop app requires Windows 10/11 x64 and Microsoft Edge WebView2. The interface is in Chinese. Verify downloads against the SHA-256 manifest on the [1.0.42 release page](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.42).

![OpenDraw displaying the four rule 19 examples](docs/images/opendraw-rule19.png)

Open the included `rule-19.chemdoc`. Select the entire structure at the top left and use the **结构** (Structure) menu to generate an English name. It gives *phenylmagnesium chloride*. To name the coordination salt, include all four potassium ions. For the nucleotide, choose the biochemical naming command in the same menu.

To edit structures in Word or PowerPoint, enable the double-click editing association in OpenDraw, select a structure and press `Ctrl+J`. Paste into Office, double-click the object, make your changes, click **更新文档** (Update document), then save the Office document. Enable the association again if you move the app.

For MCP, run `.\runtime\node.exe .\mcp\config.mjs` in the extracted MCP edition. It prints the paths to use in your client configuration. If you move the directory, update the client paths. Structure analysis and naming run locally. An explicit PubChem lookup sends the query to PubChem.

Format compound numbers, yields, isotope labels and reaction conditions in one text box. Character styling, wrapping and rotation are available for preparing figures. [Scientific captions (Chinese)](docs/figure-text.md)

[Naming examples and scope (Chinese)](docs/naming-guide.md) · [MCP setup (Chinese)](docs/MCP.md) · [Build instructions](docs/BUILD.md) · [Third-party licenses](THIRD_PARTY_LICENSES.txt)

[Report a software bug](https://github.com/Nanamiwww/OpenDraw/issues/new?template=bug.yml) · [Report a naming issue](https://github.com/Nanamiwww/OpenDraw/issues/new?template=naming.yml)
