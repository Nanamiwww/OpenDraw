# 已评估总体快照

这里保存可追溯数据，不由开发oracle自动发现递归读取。最新正式总体索引是`docs/m0/formal900-population-freeze2-final.json`。

- `dev702-freeze2-final.json`是最终开发702正式案例及其当次预期/基线快照，可作为`run-dev.mjs --cases=<本文件路径>`的输入，输出必须使用新路径。
- `dev702-freeze2.json`是此前缺一项中文负控时的历史快照，保留以对应原运行，不是最新入口。
- `holdout198-original-sealed2.json`与首次实际评估的原封存文件逐字节同SHA。内部`split=holdout`、`engineRun=false`等是**封存当时的历史字段**；它们当前已经评估、复核并用于修复，不能据旧字段冒称新的未暴露盲测。
- `exposure-after-first.json`是当前暴露状态旁注：原198全部不再适合作新的盲测。原输入、原名、原角色、首轮字面对照均未被后验更改。

900只是702+198个不同正式结构的来源索引，不代表900正名或18包所有允许组合完成；109个额外覆盖和13个PBSi余项排除在900之外。独立规范裁定与首次字面对照分开保存；OPSIN对应不证明PIN或中文规范。
