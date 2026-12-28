# 本地 Wails 的来源与复验

编译仍使用 `go.mod` 指定的 `./third_party/wails/v2`。基线为 [Wails v2.12.0](https://pkg.go.dev/github.com/wailsapp/wails/v2@v2.12.0)，提交 `ebe9d32e170905ff726a3bbb3d0076282e4edc41`。Wails 的 MIT 许可全文保留在 [THIRD_PARTY_LICENSES.txt](../../THIRD_PARTY_LICENSES.txt) 及前端内置副本中。

以 Go 模块代理的原始 ZIP 为基线。GitHub 自动生成的源码 ZIP、展开后重新压缩的文件和完整仓库检出均不能代替它。模块摘要、go.mod 摘要、ZIP 摘要和条目数记录在 [检查工具](../../tools/wails-patches.py) 及 [补丁清单](patches.json) 中。

## 覆盖范围

* 早期本地副本包含文件裁剪、本地模块配置、拖放来源校验、渲染进程退出、Office 初始焦点、保存对话框、通知权限及相应回归测试。更新时也要复核原有内部文件系统对链接的处理。
* 现有补丁还覆盖系统库加载策略、公共控件与 GDI+ 的初始化顺序、WebView2 版本比较、浏览器与剪贴板桥接、日志和事件边界。控件初始化在设置 DLL 搜索策略后、创建窗口前完成。仍需在真实 Windows 上复验视觉样式、输入法、打开与保存、拖放、嵌入编辑和 WebView2 恢复。
* 清单把删除项列在 `removed` 中，把修改和新增项列在 `overlay` 中。每项包含改动前后摘要及以原文件为基准的行替换。区间左闭右开，从零计数。以 LF 分隔的 `SHA256  相对文件名` 记录按文件名排序后再计算整树 SHA-256。测试、许可证和嵌入资源都纳入核对。

## 操作

在 OpenDraw 根目录使用 Python 3.10 或更新版本。常规离线检查只读本地副本，能发现目录漂移，不能证明上游来源。

```powershell
python -I -B tools/wails-patches.py check
```

首次取得上游模块时可在独立的临时目录使用 `go mod download -json github.com/wailsapp/wails/v2@v2.12.0`，保留校验数据库验证。核对输出的 Sum、GoModSum 和版本，使用输出中的 Zip 路径。之后复验均可离线完成。以下命令假定 `$zip` 为该文件，`$fresh` 为副本目录外尚不存在的路径。

```powershell
python -I -B tools/wails-patches.py check --upstream $zip
python -I -B tools/wails-patches.py replay --upstream $zip --out $fresh
```

第一条命令在内存中重放并逐字节比较工作树。第二条命令将重放结果写入新目录并回读。工具不运行 ZIP 内的脚本。已经存在的目录不能作为重放目标。

仅在主动维护本地修改时，用 `python -I -B tools/wails-patches.py refresh --upstream $zip` 更新清单。审查新增、删除和每个行替换，随后重新运行上述两项复验和[构建测试](../../docs/TESTING.md)。升级上游时先审查来源、校验记录及发行变更，逐项判断原补丁是否已被上游吸收，再调整工具中的基线。勿用刷新清单消除来源不明的差异。
