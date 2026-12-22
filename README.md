# decision-map · 交互式决策导图

把讲义、讨论记录或几种方案整理成一张导图。点标题看推导，沿箭头看关系，展开多项对照阅读。勾选后，一次复制所需内容。

**v1.7.1** 修复了部分对话窗口把整组公式显示成 LaTeX 源码的问题。**没有 `visualize` 也能生成和使用完整的离线导图。**

[下载离线示例](https://github.com/Flexibility607/decision-map/releases/download/v1.7.1/demo.html) · [下载完整安装包](https://github.com/Flexibility607/decision-map/releases/download/v1.7.1/decision-map.zip) · [版本说明](https://github.com/Flexibility607/decision-map/releases/tag/v1.7.1) · [安装](#给-ai-的安装步骤) · [测试](#测试与验收)

## 把这句话发给你的 AI

```text
请从 https://github.com/Flexibility607/decision-map 安装并测试 decision-map v1.7.1。按 README 检查依赖，保留已有修改，从安装目录生成离线示例，给我示例链接和一句用法。
```

适用于能读取仓库、写入本地文件并运行命令的助手。已有 ZIP 时，直接把包交给 AI，说明按包内 README 安装和测试即可。只想体验效果，下载 `demo.html`，用浏览器打开，无需安装。

## 使用示例

**对照推导**

```text
用 $decision-map 整理这份串联 RLC 电路讲义。标题写清每步结论，保留初始条件、积分式和状态矩阵。用箭头标出求导得到哪一行方程。
```

**比较方案**

```text
用 $decision-map 整理读书会的三种形式。轮流领读需要预习，每人讲一段。自由讨论准备少，但容易跑题。先写后说能让每人都有发言材料，需要十分钟书写。按准备要求、参与方式和限制比较，资料不足处标为待核实。由我自己选择。
```

![串联 RLC 电路导图。实线连接分组，虚线标出求导、拉普拉斯变换和比较系数的关系](docs/map.png)

### 阅读与复制

1. **点标题看详情**。可以跨分组展开多项，再点 **并排对读**。对读按打开顺序排列，无需勾选。点 **返回导图** 回到分支视图。
2. **沿箭头看关系**。实线表示分组，带文字的虚线表示推导、条件或对照。点 **关系线** 可以隐藏或恢复箭头。系统开启减少动画时，虚线保持静止。
3. **调整画布**。拖动空白处平移，滚轮或双指缩放，拖动分支调整位置。点 **全图** 查看整体布局，点 **全屏** 扩大阅读区域，按 Esc 退出。客户端限制全屏时可用大图模式。
4. **勾选后复制**。勾选两项以上还能打开 **已选对比**。选好底部的格式后点 **复制**，结果按原材料顺序排列。浏览器限制剪贴板时，手动复制已选中的文本。

![全屏对读 A2 电容电压积分式、A3 状态矩阵和 B1 传递函数](docs/reading.png)

**主对话简版** 每项一行，保留完整编号路径、标题和一句摘要。演示中先勾 A3 再勾 A2，复制结果仍按 A2、A3 排列。

```text
A › A2 电流积分给出电容电压　电容电压由初值与流入的净电荷共同决定。
A › A3 电流与电压的状态方程　以电感电流和电容电压为状态量，将两条一阶方程写成矩阵形式。
```

**侧边详版** 补充共同背景、分组路径、所选正文、依据、适用条件和所选项之间的关系。上例包含积分与矩阵的 LaTeX 原文，以及 A2 求导得到 A3 第二行的关系。简版只保留标题和摘要中原有的公式。

导图只解释本轮内容。展开、选择、复制均不会发送消息或执行所选事项。**独立网页包含全部导图数据，包括折叠内容**。只分享部分条目时，使用复制按钮并核对文本。

## 依赖

| 用途 | 需要的环境 |
| --- | --- |
| 打开离线示例或已生成的导图 | 支持 JavaScript 的现代浏览器。公式排版需要 MathML |
| 运行仓库安装器、生成导图、构建自测 | Python 3.9 或以上版本，仅用标准库 |
| 可选的公式自动测试 | 支持 `--headless --dump-dom` 的 Chrome 或 Chromium |
| 在对话中直接操作导图 | 支持内联展示的客户端，且本次会话可用 `visualize` |

安装包内含 [Temml 0.14.1](https://github.com/ronkok/Temml)、数学排版样式和 [MIT 许可](decision-map/assets/temml/LICENSE)。生成和阅读无需 pip、Node.js、TeX、API 密钥、外部字体下载或本地服务器。获取仓库需要网络，下载好 ZIP 后可以离线安装。浏览器页的选择与视角只在当前页面有效。

## 给 AI 的安装步骤

用户明确要求安装或升级时执行以下步骤。只想试用时，提供离线示例即可。

1. 检查 `python3`、`python`、Windows 的 `py -3` 或助手自带的解释器，运行 `--version` 确认版本。下文用 `python` 表示找到的 Python 3.9+。缺少解释器时，在授权范围内配置，受限时说明原因并提供演示页。
2. 核对来源和已有安装。此文对应 [v1.7.1 的技能目录](https://github.com/Flexibility607/decision-map/tree/v1.7.1/decision-map)，[SKILL.md](decision-map/SKILL.md) 的 `metadata.version` 应为 `1.7.1`。只安装包含 `SKILL.md` 的内层 `decision-map/`，保留所有子目录。安装后的路径应以 `skills/decision-map/SKILL.md` 结尾。已有同名技能时先按[升级与回退](#升级与回退)处理。
3. 从下面两种方式中选一种。没有指定范围时安装到个人目录。有本地安装包时直接用方式二。安装后进入实际安装目录，完成[测试与验收](#测试与验收)，交付可打开的示例。

### 方式一 · Codex 的 skill-installer

进入本机 `skill-installer` 技能目录，确认其中存在 `scripts/install-skill-from-github.py`，执行

```sh
python -B -X utf8 scripts/install-skill-from-github.py --repo Flexibility607/decision-map --ref v1.7.1 --path decision-map
```

这条命令只安装指定标签下的技能子目录。记录返回的安装路径。没有该脚本或只想安装到指定项目时，用方式二。

### 方式二 · ZIP 或 Git

解压 [decision-map.zip](https://github.com/Flexibility607/decision-map/releases/download/v1.7.1/decision-map.zip)，进入同时包含 `install.py` 和 `README.md` 的目录。用 ZIP 无需 Git。也可用下面两行取得同一版本的源码

```sh
git clone --branch v1.7.1 --depth 1 https://github.com/Flexibility607/decision-map.git decision-map-v1.7.1
cd decision-map-v1.7.1
```

按安装范围只执行一条命令。示例中的路径需替换成实际路径。

| 范围 | 在含有 `install.py` 的目录运行 | 安装位置 |
| --- | --- | --- |
| 个人 | `python -I -S -B -X utf8 install.py` | `$CODEX_HOME/skills/decision-map`，未设置时为 `~/.codex/skills/decision-map` |
| 单个项目 | `python -I -S -B -X utf8 install.py --project "<已有项目的绝对路径>"` | 该项目下的 `.agents/skills/decision-map` |

首次安装会先在临时目录自测，通过后再安装并复测。返回的 `skill` 指向已安装的 `SKILL.md`，所在文件夹就是后续命令的工作目录。首次成功为 `action=installed`，相同内容再次运行返回 `action=unchanged`。不同版本、文件缺失或有本地修改时，安装器会停止并保留原件。

### 升级与回退

- 先定位当前生效的 `SKILL.md`，核对版本和个人或项目范围。相同版本且文件一致时直接自测，避免重复安装。
- 从旧版升级时，先将旧目录完整备份到技能搜索目录之外并核对备份。若检测到自定义修改，先说明差异并保留修改。确认有升级授权后腾出原路径，在同一范围装入新版。官方安装器遇到已存在的目标也会停止。
- 新版验收失败时，将新目录移出技能搜索目录，恢复备份并重新核对技能列表。卸载时只需移出对应的技能目录。既有网页仍可打开，升级不会改写旧图。

## 测试与验收

### 1. 从实际安装目录生成演示页

在**已安装的** `decision-map/` 下执行。将 `<输出目录>` 换成技能目录外已有、可写的绝对路径。选择新文件名，已有文件不会被覆盖。

```text
python -I -S -B -X utf8 scripts/self_test.py --demo "<输出目录>/decision-map-demo.html"
```

退出码为 0 且 `status=PASS`、`groups=2`、`items=5` 即通过构建自测。`example` 和 `study` 两份样例均会构建独立网页和内联片段，`--demo` 保留电路学习示例。省略 `--demo` 时只使用临时文件。

### 2. 检查公式与交互

如果 Chrome 或 Chromium 支持 `--headless --dump-dom`，可在技能目录运行

```text
python -I -S -B -X utf8 scripts/self_test.py --browser "<Chrome 或 Chromium 可执行文件的绝对路径>"
```

`browser=math_both_modes` 表示同一内联片段在标准模式和兼容模式下都通过了行内变量、积分、分行等式与矩阵检查。默认自测返回 `browser=not_tested`。两种命令的 `host=not_tested` 均表示脚本没有检查聊天客户端。

打开生成的演示页，按下表核对实际操作。自动测试请使用隔离的剪贴板。

| 操作 | 应看到的结果 |
| --- | --- |
| 展开 A2、A3 和 B1，点并排对读 | 积分上下限可见，状态矩阵有两行，传递函数的分子、分母分开排版 |
| 查看 A2 与 A3 之间的关系，关掉再打开关系线 | 虚线从 A2 指向 A3，标注为 **求导得第二行**，已展开内容不变 |
| 先勾 A3 再勾 A2，分别复制两种格式 | 简版依次以 `A › A2`、`A › A3` 开头。详版含 `\int`、`\begin{bmatrix}` 和两项的关系，不含 B1 正文 |
| 拖动、缩放，进入全屏再退出 | 能移动和缩放画布，退出后仍展开三项、勾选两项 |

### 3. 检查 Codex 并交付

在技能列表或新对话中查找 `$decision-map`。找不到时检查安装层级、项目范围和同名副本，再重新加载客户端。可直接发送

```text
用 $decision-map 展示自带的 references/study.json，让我对读电容电压积分式和状态矩阵。
```

当前会话支持内联展示且有 `visualize` 时，按其规范用 `--inline` 交付并核对实际显示。缺少内联能力或能力未知时，用 `--standalone` 交付可点击的离线网页。无需另装 `visualize`。

向用户给出版本、安装路径、演示链接和一句调用示例。分别说明构建、浏览器、技能识别、对话内显示的核验结果，未执行的项目注明未验证。

## 用自己的数据生成

在技能目录运行以下命令。把 `references/study.json` 换成自己的 UTF-8 JSON 路径即可。输出文件名使用小写英文字母、数字和连字符，以 `.html` 结尾。

```text
python -B -X utf8 scripts/validate_data.py references/study.json
python -B -X utf8 scripts/build_map.py references/study.json "<输出目录>/my-map.html" --standalone
```

[电路学习示例](decision-map/references/study.json) · [课程汇报示例](decision-map/references/example.json) · [数据格式与公式](decision-map/references/data-schema.md) · [其他示例](decision-map/references/examples.md) · [两种复制格式](decision-map/references/discussion.md)

## 公式显示异常时

- **整张图出现带下划线的源码**。先核对安装版本。旧图内嵌了生成时的排版代码，需用 v1.7.1 和原始材料重新生成。再用 `--browser` 检查两种文档模式，分别打开新生成的独立页和对话内导图。
- **只有个别式子保留源码**。检查[公式定界符与 JSON 转义](decision-map/references/data-schema.md#公式与换行)，再查 [Temml 支持的命令](https://temml.org/docs/en/supported)。无法解析的公式会原样保留，其他内容仍可阅读。
