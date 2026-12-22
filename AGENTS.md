# decision-map v1.7.1

本仓库包含一个可独立安装的 Codex 技能。用户只要求了解功能或查看示例时，无需安装。

## 安装与升级

1. 阅读 [README 的安装步骤](README.md#给-ai-的安装步骤)。检查 Python 3.9+、已有同名技能和用户指定的安装范围。默认装到个人目录。
2. 本版本的 Git 标签为 `v1.7.1`。联网安装可用 `skill-installer` 指定 `--ref v1.7.1 --path decision-map`。已有本地包时，在含有 `install.py` 的目录运行 `python -I -S -B -X utf8 install.py`。两种方式选一种。只安装包含 [SKILL.md](decision-map/SKILL.md) 的内层目录，保留所有子目录。
3. 升级前识别本地修改并将原版完整备份到技能目录之外，避免同名副本。安装器不会覆盖冲突文件。安装后核对实际生效路径和 `metadata.version`。

## 使用与验收

- 从实际安装目录运行 `python -I -S -B -X utf8 scripts/self_test.py`。加 `--demo` 和技能目录外的新 HTML 文件路径可交付示例。可选 `--browser` 参数使用支持 `--headless --dump-dom` 的 Chrome 或 Chromium 完整路径。
- 按 [README 的验收步骤](README.md#测试与验收) 复核 A2 积分、A3 矩阵、关系箭头、并排对读和两种复制格式。分别报告构建、浏览器操作、客户端识别和对话内显示。未验证的项目如实标注。
- 使用时遵循 [SKILL.md](decision-map/SKILL.md)。会话无内联能力或能力未知时用 `--standalone` 提供可离线打开的网页，无需额外安装 `visualize`。只整理本轮材料，勾选和复制不授权执行。

## 仓库维护

修改后从仓库根目录运行 `python -I -S -B -X utf8 decision-map/scripts/self_test.py`。增删分发文件时同步核对 `install.py` 的 `FILES`。测试材料、截图和演示只使用虚构数据。
