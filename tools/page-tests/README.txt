OpenDraw 浏览器页面测试（1.0.25）

在 Chromium 页面里驱动程序本身（frontend/dist），检查提示框、命名菜单的整个流程与耗时。
Wails 宿主由 fake.js 代替，所以不需要 Windows，也不测试 Word / PowerPoint。

准备（一次）：
  pip install playwright
  python -m playwright install chromium

运行：
  1. 在一个终端里提供页面：
       cd frontend/dist
       python -m http.server 8765 --bind 127.0.0.1
  2. 在另一个终端里：
       python tools/page-tests/t_ui125.py     （提示框点击 / 滚轮不穿透、居中、盐记录与分开的结构、同位素 / P / B / 芘、停止命名、中文数词括号；输出 pass / total）
       python tools/page-tests/t_time125.py   （整个界面操作的耗时与主线程最长停顿，单位 ms）

  端口或地址不同时设环境变量 OPENDRAW_URL，例如 OPENDRAW_URL=http://127.0.0.1:9000/index.html。

以前各版的页面测试（共 49 组）在开发环境中运行，不随源码提供；结果见 docs/naming-scope.md 第 0.8 节。
