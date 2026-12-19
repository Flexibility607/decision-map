# decision-map · 交互式决策导图

把这次对话里的材料整理成一张能展开、对照和复制的导图。由你选择看哪几项、把哪些内容带到另一个对话。**没有 `visualize` 也能生成和使用完整导图。**

## 把这句话发给你的 AI

```text
帮我安装并测试 https://github.com/Flexibility607/decision-map ，按仓库说明检查依赖，生成一张能打开的示例导图，告诉我怎么用。
```

适用于能访问 GitHub、读写本地文件并运行命令的编程助手。项目默认面向 Codex。只想看效果，可以[下载离线示例](https://github.com/Flexibility607/decision-map/releases/latest/download/demo.html)，用浏览器打开。也可以[下载完整试用包](https://github.com/Flexibility607/decision-map/releases/latest/download/decision-map.zip)。

![在原图上同时展开开场方式和补充证据，勾选两项后可以复制](docs/map.png)

点选项名展开详情，勾选框决定复制哪些内容。拖动空白处平移，滚轮或双指缩放，拖动分支可调整位置。右上角进入全屏，按 Esc 退出。展开两项后选择 **并排对读**，可按相同维度逐行比较。

![同一段语音的两种展示方式，按适用场景、准备材料和局限并排对读](docs/reading.png)

- **主对话简版** 每项一行，保留名称和一句摘要。
- **侧边详版** 补充共同背景、所选项的编号、正文、依据与限制，便于在新对话里继续阅读。

展开、勾选和复制相互独立。导图不会代发消息、执行所选项目或安排后续工作。

## 依赖

| 需求 | 必需条件 | 是否需要 visualize |
| --- | --- | --- |
| 打开演示或已生成的网页 | 支持 JavaScript 的现代浏览器，建议新版 Chrome 或 Edge | 不需要 |
| 安装器、生成、自测 | Python 3.9+，只用标准库 | 不需要 |
| 在对话中直接交互 | 支持内联展示的客户端和当前可用的 `visualize` 技能 | 需要 |

没有内联展示时，AI 会交付一个可离线打开的 HTML 文件。两种模式共用布局与交互代码。浏览器页的勾选和视角仅在本页有效。安装和生成均不需要 pip、Node.js、API 密钥或本地服务器。下载代码需要网络，已有 ZIP 则可离线安装。

## 给 AI 的安装步骤

**版本 v1.6.0** · 技能目录为 [decision-map/](decision-map/)，入口为 [SKILL.md](decision-map/SKILL.md)。只安装这一层目录。用户只要求了解或查看时，先介绍功能即可。

1. **检查环境**。在可执行命令中查找 `python3`、`python`、Windows 的 `py -3` 或助手自带的 Python，实际运行 `--version` 确认至少 3.9。下文以 `python` 表示找到的解释器。若缺失，在用户授权范围内配置 Python，受限时明确说明，仍可直接提供离线示例。无需为了安装本技能额外安装 `visualize`。
2. **选择一种安装途径**。先检查同名技能，避免在多个位置重复安装。按用户指定的范围操作。未指定时使用个人目录。遇到不同版本或本地修改，保留原件，先说明差异，不覆盖。
3. **从安装后的目录自测**。执行下方命令保留可供查看的示例。根据当前客户端的实际能力，分别报告安装路径、构建测试、技能识别与浏览器验收情况。没有执行的项目标明未验证。给出示例文件链接和一句调用示范即可。

### 已有 Codex 的 skill-installer

从 [固定版本的技能目录](https://github.com/Flexibility607/decision-map/tree/v1.6.0/decision-map) 安装。可按 [官方安装器的 GitHub 用法](https://github.com/openai/skills/blob/main/skills/.system/skill-installer/SKILL.md) 执行下列命令。将脚本路径换成当前环境中安装器的实际路径。

```text
python -B -X utf8 "<skill-installer>/scripts/install-skill-from-github.py" --repo Flexibility607/decision-map --ref v1.6.0 --path decision-map
```

### 从 ZIP 或 Git 仓库安装

解压完整试用包，或用下列命令获取同一版本。在含有 `install.py` 的仓库根目录操作。没有 Git 时直接使用 ZIP。

```sh
git clone --depth 1 --branch v1.6.0 https://github.com/Flexibility607/decision-map.git
cd decision-map
python -I -S -B -X utf8 install.py
```

个人安装位置为 `$CODEX_HOME/skills/decision-map`，未设置变量时为 `~/.codex/skills/decision-map`。若只在一个项目中使用，**将最后一条命令替换为**下列命令，安装到[项目技能目录](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) `.agents/skills/decision-map`。

```text
python -I -S -B -X utf8 install.py --project "<现有项目目录>"
```

安装器只复制技能文件，安装前后运行构建自测。相同内容可重复运行，输出 `unchanged`。不使用安装器时也可直接复制 `decision-map/`，确认路径末尾为 `skills/decision-map/SKILL.md`。

### 自测并交付示例

在实际安装的 `decision-map/` 目录运行。将路径替换成技能目录外、已有可写目录内的**新文件**。省略 `--demo` 时只在临时目录测试。

```text
python -I -S -B -X utf8 scripts/self_test.py --demo "<输出目录>/decision-map-demo.html"
```

- **构建验证**。退出码为 0，返回 `status=PASS`、`groups=2`、`items=5`。脚本验证虚构输入、两种输出的内嵌数据、离线脚本完整性、错误输入和已有文件保护。`host` 和 `browser` 默认显示 `not_tested`。
- **客户端识别**。在 Codex 的技能列表或新对话中检查 `$decision-map`。若尚未显示，检查目录层级和重复安装，再重启客户端。只能访问文件系统时，不宣称已被客户端识别。
- **浏览器验收**。有浏览器操作能力时，打开刚生成的网页，点 A1 和 A2，再点并排对读。检查全屏、拖动、缩放和退出后状态。勾选两项，确认两种复制格式可切换。自动测试时使用隔离剪贴板，避免覆盖用户已有内容。浏览器限制复制时可手动复制选中的文本。

## 使用示例

```text
用 $decision-map 整理这次读书会的三种形式。轮流领读需要预习，每人讲一段。
自由讨论准备少，但容易跑题。先写后说能让每人都有发言材料，需要十分钟书写。
按准备要求、参与方式和限制比较，资料不足的地方标成待核实。由我自己选择。
```

也可以直接在技能目录用命令生成网页。示例使用[虚构的课程汇报材料](decision-map/references/example.json)。自定义内容参考[数据格式](decision-map/references/data-schema.md)和[其他示例](decision-map/references/examples.md)。

```text
python -B -X utf8 scripts/validate_data.py references/example.json
python -B -X utf8 scripts/build_map.py references/example.json "<输出目录>/my-map.html" --standalone
```

独立页使用 `--standalone`。仅在兼容的内联展示环境使用 `--inline`。构建器不会覆盖旧文件。**网页包含全部导图数据，包括尚未展开的内容。** 分享自己的网页前，请检查敏感信息。若只分享几项，可用复制按钮。

卸载时，将本次安装的 `decision-map` 文件夹移出技能目录即可。已经生成的独立网页仍可使用。
