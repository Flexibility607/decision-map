# decision-map

用户要求安装本仓库时，按 [README 的安装步骤](README.md#给-ai-的安装步骤) 检查依赖、选择一种安装方式，并从安装后的目录自测。技能位于 [decision-map/](decision-map/SKILL.md)。只查看或解释仓库时无需安装。

使用时按 [SKILL.md](decision-map/SKILL.md) 整理当前材料。Python 3.9+ 即可生成交互网页，当前会话缺少内联能力时使用 `--standalone`。交付前区分构建自测、客户端识别与浏览器操作，逐项据实报告。

修改技能后可从仓库根目录运行 `python -I -S -B -X utf8 decision-map/scripts/self_test.py`。新增或移除分发文件时同步核对 `install.py` 的文件清单。测试及演示只使用虚构数据。
