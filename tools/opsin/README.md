# OPSIN 的浏览器版本

“按名称查找结构”在本机解析英文系统名，用的是 [OPSIN](https://github.com/dan2097/opsin) 2.10.0（MIT 许可，Daniel Lowe 等）。OPSIN 是 Java 程序，这里用 [TeaVM](https://teavm.org/) 0.14.1 把它编译成 JavaScript。

产物在 `frontend/dist/lib/opsin/`，随源码一起保存。平常编译 OpenDraw 不需要重做，升级 OPSIN 时才需要。

## 组成

| 位置 | 内容 |
|---|---|
| `pom.xml` | 取 OPSIN 发布在 Maven Central 的源码并编译 |
| `src/main/java/opendraw/` | 导出给页面的函数，以及读取 OPSIN 自带 XML 的小型解析器 |
| `src/main/java/uk/`、`dk/`、`org/` | 替换件：资源改由页面传入，自动机改为紧凑存储，日志和 CML 输出去掉 |
| `src/pack/java/Pack.java` | 把 OPSIN 的词表、规则和自动机打包成 `opsin.dat` |

OPSIN 的解析代码没有改动，只把 `javax.xml.stream` 的引用换成上面的小型解析器。

## 重新生成

需要 JDK 11 以上和 Maven。在本目录运行：

```
mvn process-classes
mvn dependency:copy -Dartifact=uk.ac.cam.ch.opsin:opsin-core:2.10.0 -DoutputDirectory=target/lib
mvn dependency:copy -Dartifact=dk.brics:automaton:1.12-4 -DoutputDirectory=target/lib
java -cp target/lib/automaton-1.12-4.jar src/pack/java/Pack.java target/lib/opsin-core-2.10.0.jar target/opsin.dat
```

然后把 `target/web/opsin.js` 和 `target/opsin.dat` 复制到 `frontend/dist/lib/opsin/`，回到源码根目录运行：

```
node tools/test-names.mjs
node tools/test-names-ui.cjs
```

第一项拿保存的 3379 个 OPSIN 结果逐条对照，第二项检查界面。
