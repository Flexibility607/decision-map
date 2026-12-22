# 虚构输入示例

每段 JSON 可单独运行。先确定用户需要比较什么。只需圈选议题时可直接参考[最小输入](data-schema.md)。

## 串联 RLC 电路的状态方程和传递函数

[完整学习示例](study.json)从元件方程推导电容电压的传递函数。标题直接给出各步结论，A 组写时域方程，B 组写零初始条件下的变换与系数比较。示例包含行内变量、多行推导、矩阵、根号、积分和带标注的关系箭头。自测的 `--demo` 输出这份离线示例。

## 课程汇报的开场与补充材料

开场只能选一种，比较时可以同时勾选。补充材料可跨组选择。所有差异都用文字表述。

[查看完整 JSON 输入](example.json)。自测也检查这份无公式的输入，确认无需载入公式组件。

## 研究问题与尚缺的证据

保留多层分组。没有证据的单元格留空，即省略对应键。开放问题可以只写简要说明。

```json
{
  "version": 1, "key": "reading-methods", "title": "读书会 · 选哪条研究线索", "root": "研究方向",
  "criteria": ["研究问题", "可用材料", "验证难点"],
  "groups": [
    {"id": "R", "name": "课堂观察", "children": [
      {"id": "R1", "name": "提问方式", "items": [
        {"id": "R1a", "name": "比较提问顺序", "brief": "观察先提问再阅读时的讨论过程。",
         "attributes": {"研究问题": "提问顺序会改变讨论内容吗", "可用材料": "两份模拟讨论记录", "验证难点": "两次阅读材料难度不同"}}
      ]},
      {"id": "R2", "name": "参与方式", "items": [
        {"id": "R2a", "name": "先写后说", "brief": "先记下想法，再进入讨论。",
         "attributes": {"研究问题": "书写准备会影响发言吗", "验证难点": "需区分准备时间与书写方式的影响"}}
      ]}
    ]},
    {"id": "Q", "name": "待讨论", "items": [
      {"id": "Q1", "name": "确定观察方法", "brief": "讨论内容和发言次数分别适合说明什么？", "status": "unknown"}
    ]}
  ]
}
```

## 版本规划与前置条件

按功能分组。确认能否独立交付时需看前置项，无需给每项估算工时。

```json
{
  "version": 1, "key": "notes-functions",
  "title": "笔记工具 · 功能之间的关系", "root": "功能范围",
  "background": "版本比较依赖已保存的历史记录，历史记录来自每次保存的草稿。",
  "groups": [
    {"id": "E", "name": "编辑", "batch": true, "items": [
      {"id": "E1", "name": "保存草稿", "brief": "关闭后仍能继续编辑。"},
      {"id": "E2", "name": "保留历史版本", "brief": "从已保存的草稿中选择旧版本。", "requires": ["E1"]}
    ]},
    {"id": "V", "name": "查阅", "items": [
      {"id": "V1", "name": "比较两个版本", "brief": "并排查看两次保存之间的修改。", "requires": ["E2"], "detail": "同一份笔记的两个版本分别显示在左右两栏，行内标出删改。"}
    ]}
  ]
}
```

## 确实需要合计时的预算示例

两组共用一套物料。用相同的标识去重，等报价齐全后再推算结余。

```json
{
  "version": 1, "key": "reading-room", "title": "阅读角 · 采购组合", "root": "阅读角",
  "metric": {"label": "预计支出", "unit": "元", "digits": 0, "projection": {"label": "预算结余", "start": 800, "sign": -1}},
  "groups": [
    {"id": "A", "name": "布置", "batch": true, "items": [
      {"id": "A1", "name": "阅读灯", "amount": 120, "brief": "供阅读区使用。", "status": "estimate"},
      {"id": "A2", "name": "展示架", "amount": 180, "bucket": "rack", "brief": "两区共用一套。", "status": "estimate"}
    ]},
    {"id": "B", "name": "陈列", "items": [
      {"id": "B1", "name": "共享展示架", "amount": 180, "bucket": "rack", "brief": "与 A2 共用。", "status": "estimate"},
      {"id": "B2", "name": "展签", "brief": "数量和报价尚未确定。", "status": "unknown"}
    ]}
  ]
}
```
