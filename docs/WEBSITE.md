# 官网、GitHub 首页与在线手册

[中文导览](tour.md)　[Product tour](tour.en.md)　[素材来源](images/README.md)　[构建 Windows 版](BUILD.md)

## 快速预览

使用 Node.js 24，在源码根目录运行。输出目录必须是新目录。可直接打开生成的 `index.html`。英语入口为 `index-en.html`。

```powershell
node tools/site/build.mjs .build/web
node tools/site/check-docs.mjs
node tools/site/showcase.mjs --check
node tools/test-gallery.mjs
```

网站由本仓库中的 HTML、CSS、JavaScript 和公开结构示例生成，部署时无需 Node 服务。没有远程字体、访问统计或第三方脚本。首页提供五个名称与原子联动的结构。案例库可按类别筛选，或输入部分中英文名称搜索。入口 `manual/index.html#en/guide-24` 会打开英文手册的命名章节，改换语言后仍保持章节位置。

| 模式 | 生成方式 | 下载行为 |
| --- | --- | --- |
| 功能预览 | `node tools/site/build.mjs .build/web` | 说明页面展示的版本，仅跳转到当前正式发布页 |
| 离线候选 | `node tools/site/build.mjs .build/local/site local` | 核验同级 `.build/local/packages/` 中的五个文件和 `SHA256SUMS.txt`，只链接同一目录下的候选 |
| 公开预发布 | `node tools/site/build.mjs .build/rc prerelease` | 仅匹配已发布的预览标签、五个附件及同版校验表。计算版提供组装工具，运行时从原发布方下载 |
| 正式版 | `node tools/site/build.mjs .build/live release` | 查询指定的 GitHub 正式版。标签、文件、上传状态、摘要或校验表不符时停止 |

本地候选目录只用于交付。请勿上传其中的安装程序、测试文件或本地构建页。部署内容应为预览、公开预发布或正式构建目录内的静态文件。保留 `manual`、`assets` 和 `examples` 的相对层级。

## 验证界面

在 Windows 上准备 Chrome。以下测试使用 Playwright 的新浏览器配置，先检查本地文件，再通过随机端口的回环地址测试站点子目录。测试不打开安装程序。运行时的截图与测试结果留在输出目录。

```powershell
npm install --ignore-scripts --no-audit --no-fund
node tools/site/test.cjs .build/web .build/file-check
node tools/site/test.cjs .build/web .build/pages-check --http
```

逐个核对桌面和移动端布局、名称片段、键盘访问、双语图例、图片弹窗、筛选及示例下载。手册沿用编辑器现有正文、搜索和图片，按十种语言核对章节及图片字节。图文手册中的教学标号用于指示点击位置。功能导览使用无教学标注的原始界面与导出图，保留化学位次、键型、数值和实际吸附辅助线。

## 更新截图与结构

仅更换素材时，在干净的工作副本运行下列命令。前两组截图来自编辑器前端及公开样例。生成 GIF 另需 `sharp@0.35.5`，常规网站构建直接使用仓库中的成图。

```powershell
npm install --no-save --no-audit --no-fund sharp@0.35.5
node tools/site/capture.cjs .build/captures
node tools/site/figures.cjs .build/captures
node tools/site/tour.cjs
node tools/site/banner.cjs
node tools/site/showcase.mjs
node tools/site/check-docs.mjs
```

工作台将名称片段、位次、原子和键的对应关系写入 `tools/site/structures.json`。构建时核对源图稿的 SHA-256、几何和矢量图形。若改变结构、命名或显示规则，请重新采集并人工检查每种语言的对应关系。手册之外的图片不得直接使用带步骤标注的教学图。图内不重复页面标题。Office 动图为编辑流程示意，原生宿主往返需单独验证。

## GitHub 配置

- 首页简介建议使用“开源 Windows 化学结构编辑器，支持复杂结构中文命名、反应路线绘制与本地分子轨道计算。”英文可用“Open-source chemical drawing for Windows with Chinese nomenclature, reaction schemes and local orbital calculations.”
- 主题建议为 `chemistry`、`chemical-drawing`、`chemical-nomenclature`、`cheminformatics`、`windows`、`mcp`。仓库分享图使用 [1280 × 640 封面](images/social-preview.png)。保留中英文 README 互链。
- 在仓库 Pages 设置中选择 [GitHub Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)，限制 `github-pages` 环境只允许主分支和经审批的部署。手动执行 `Pages`，选择 `preview`、`prerelease` 或 `release`。先验证部署结果，再将实际地址填入 Website。自定义域名时同步调整页面分享图地址。
- 社区问答可使用 Discussions。公开错误、命名和功能需求分开填写。安全问题按[私密报告流程](../SECURITY.md)处理。确认没有活跃项目后再调整 Projects 可见性。分支维护需单独核对提交、开放中的 PR 与分支保护。
- 首页下载区位于两份 README 的 `public-downloads` 标记之间。正式包上线并核对下载后，再按[发布流程](RELEASE.md)生成匹配的下载链接。请保留预览版本与正式版本的区别。
