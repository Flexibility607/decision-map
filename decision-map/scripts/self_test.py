"""Test the installed skill using only Python's standard library and fictional data."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory

BASE = Path(__file__).resolve().parents[1]
EXAMPLE = BASE / "references" / "example.json"


def check(condition, message):
    if not condition:
        raise ValueError(message)


def run(name, *args, rejected=False):
    command = [sys.executable, "-I", "-S", "-B", "-X", "utf8", str(BASE / "scripts" / name)]
    result = subprocess.run(command + list(map(str, args)), capture_output=True, timeout=30)
    if rejected:
        check(result.returncode == 2, f"{name} 未按预期拒绝错误输入")
        return
    check(result.returncode == 0, f"{name} 运行失败，请检查技能文件和 Python 版本")
    return json.loads(result.stdout)


def inspect_output(path, source, standalone):
    page = path.read_text(encoding="utf-8")
    data = re.findall(r'<script type="application/json" id="(dm-[a-f0-9]+)-data">(.*?)</script>', page, re.S)
    check(len(data) == 1 and json.loads(data[0][1]) == source, "导图内嵌数据与示例不一致")
    check(f'<section id="{data[0][0]}"' in page and "__MAP_" not in page, "模板填充不完整")
    check("function mountScreen()" in page and 'data-part="copy"' in page, "缺少交互组件")
    check(page.startswith("<!doctype html>") == standalone, "输出模式不符")
    if standalone:
        scripts = re.findall(r"<script>(.*?)</script>", page, re.S)
        check(len(scripts) == 1 and "window.openai" not in page, "离线页缺少脚本或仍引用宿主接口")
        digest = base64.b64encode(hashlib.sha256(scripts[0].encode()).digest()).decode()
        check(f"script-src 'sha256-{digest}'" in page and "default-src 'none'" in page,
              "离线页脚本与内容安全策略不匹配")
        check(not re.search(r"<(?:script|link|img|iframe)\b[^>]*\s(?:href|src)=", page, re.I), "存在外部资源")
    else:
        check("window.openai" in page, "缺少对话内交互接口")


def self_test(demo=None):
    check(sys.version_info >= (3, 9), "请使用 Python 3.9 或更高版本")
    for name in ("SKILL.md", "agents/openai.yaml", "references/data-schema.md", "references/interaction.md",
                 "references/discussion.md", "references/examples.md"):
        check((BASE / name).is_file(), f"缺少 {name}")
    expected = {"groups": 2, "items": 5, "buckets": 0}
    source = json.loads(EXAMPLE.read_text(encoding="utf-8"))
    check(run("validate_data.py", EXAMPLE) == expected, "示例应有 2 组 5 项")
    with TemporaryDirectory(prefix="decision-map-") as directory:
        tmp = Path(directory)
        for mode in ("inline", "standalone"):
            target = tmp / (mode + ".html")
            stats = run("build_map.py", EXAMPLE, target, "--" + mode)
            check(stats.pop("bytes") == target.stat().st_size and stats == expected, "构建统计与文件不一致")
            inspect_output(target, source, mode == "standalone")

        offline = tmp / "standalone.html"
        original = offline.read_bytes()
        run("build_map.py", EXAMPLE, offline, "--inline", rejected=True)
        check(offline.read_bytes() == original, "构建器覆盖了已有文件")
        invalid = tmp / "invalid.json"
        invalid.write_text('{"version":1}', encoding="utf-8")
        run("validate_data.py", invalid, rejected=True)
        run("build_map.py", invalid, tmp / "invalid.html", "--standalone", rejected=True)
        check(not (tmp / "invalid.html").exists(), "无效输入产生了文件")
        if demo is not None:
            check(BASE not in demo.resolve().parents, "请将演示文件放在技能目录之外")
            check(demo.suffix.lower() == ".html", "演示文件须使用 .html 后缀")
            with demo.open("xb") as stream:
                stream.write(original)
    return {"status": "PASS", "groups": 2, "items": 5, "standalone": "built", "inline": "built",
            "browser": "not_tested", "host": "not_tested"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--demo", type=Path, help="save a new offline demo outside the skill")
    args = parser.parse_args()
    try:
        print(json.dumps(self_test(args.demo)))
    except FileExistsError:
        parser.error("演示文件已存在，请指定新文件名")
    except (OSError, ValueError, KeyError, subprocess.TimeoutExpired) as exc:
        parser.error(str(exc))
