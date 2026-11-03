# 已评估总体快照

这些文件保留历史输入、独立预期及基线，不由开发 oracle 的自动发现递归读取。每份 `dev702-*.json` 属于其文件名标明的冻结轮次，可通过 `run-dev.mjs --cases=<路径>` 显式复验；输出必须使用新路径。

- `dev702-freeze2*.json`、`dev702-freeze3*.json` 是中间阶段的案例快照，仍保留以复现历史和追溯期望变化。
- `dev702-freeze4-final.json` 对应本组冻结 4。该组最终总体索引见 [formal900-population-freeze4-final.json](../../../docs/m0/formal900-population-freeze4-final.json)，并非当前程序重新验收的结论。
- `holdout198-original-sealed2.json` 保留首次评估的原封存输入。`split=holdout`、`engineRun=false` 是当时的字段；这些输入后来已评估并用于修复，不能作为新的未暴露盲测。
- `exposure-after-first.json` 记录暴露情况。原输入、预期、角色与首轮结果不会因后续修复而回填。

900 是 702+198 个正式结构的来源索引，不表示 900 个正名或所有组合完成；额外覆盖和已知组合余项另计。OPSIN 对应也不证明 PIN 或中文规范。

被后续冻结替代的生成报告见 [历史索引](../../../docs/HISTORY.md)。本目录中的输入数据没有删除或更改。
