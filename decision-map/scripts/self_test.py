"""Test the installed skill using only Python's standard library and fictional data."""
import argparse
import base64
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory

BASE = Path(__file__).resolve().parents[1]
EXAMPLE = BASE / "references" / "example.json"
STUDY = BASE / "references" / "study.json"


def check(condition, message):
    if not condition:
        raise ValueError(message)


def run(name, *args, rejected=False, warnings=0):
    command = [sys.executable, "-I", "-S", "-B", "-X", "utf8", str(BASE / "scripts" / name)]
    result = subprocess.run(command + list(map(str, args)), capture_output=True, timeout=30)
    if rejected:
        check(result.returncode == 2, f"{name} 未按预期拒绝错误输入")
        return
    check(result.returncode == 0, f"{name} 运行失败，请检查技能文件和 Python 版本")
    check(result.stderr.decode("utf-8").count("标题提示") == warnings, "标题检查结果与预期不符")
    return json.loads(result.stdout)


class LocalPage(HTMLParser):
    """Check actual markup. The embedded math library also contains HTML literals."""
    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in ("href", "src", "srcset", "poster", "data", "xlink:href"):
                check(value and value.startswith("#"), "存在外部资源")


def inspect_output(path, source, standalone):
    page = path.read_text(encoding="utf-8")
    data = re.findall(r'<script type="application/json" id="(dm-[a-f0-9]+)-data">(.*?)</script>', page, re.S)
    check(len(data) == 1 and json.loads(data[0][1]) == source, "导图内嵌数据与示例不一致")
    check(f'<section id="{data[0][0]}"' in page and "__MAP_" not in page, "模板填充不完整")
    check("function mountScreen()" in page and 'data-part="copy"' in page, "缺少交互组件")
    check(page.startswith("<!doctype html>") == standalone, "输出模式不符")
    math = source["key"] == "series-rlc"
    check(("/* Temml 0.14.1" in page) == math, "公式组件加载条件不符")
    if math:
        check("Copyright (c) 2020 Ron Kok" in page and "temml.render(" in page, "缺少公式组件许可或入口")
        check("function makeRelations(" in page and 'data-part="relations"' in page, "缺少关系线")
        check(r"\begin{bmatrix}" in source["groups"][0]["items"][2]["detail"], "缺少矩阵示例")
        check(len(source["relations"]) == 3, "缺少学习示例的关系")
    if standalone:
        scripts = re.findall(r"<script>(.*?)</script>", page, re.S)
        check(len(scripts) == 1 and "window.openai" not in page, "离线页缺少脚本或仍引用宿主接口")
        digest = base64.b64encode(hashlib.sha256(scripts[0].encode()).digest()).decode()
        check(f"script-src 'sha256-{digest}'" in page and "default-src 'none'" in page,
              "离线页脚本与内容安全策略不匹配")
        parser = LocalPage()
        parser.feed(page)
        parser.close()
    else:
        check("window.openai" in page, "缺少对话内交互接口")


def check_inputs(tmp):
    """Reject broken references and private data. Older vague titles stay readable."""
    source = json.loads(STUDY.read_text(encoding="utf-8"))
    sample = tmp / "check.json"

    def validate(**options):
        sample.write_text(json.dumps(source, ensure_ascii=False), encoding="utf-8")
        return run("validate_data.py", sample, **options)

    links = source["relations"]
    for edge in ({"from": "B", "to": "X", "label": "引用"},
                 {"from": "A", "to": "A", "label": "自身"},
                 {"from": "A2", "to": "B2", "label": "比较", "both": 1},
                 {"from": "B", "to": "A", "label": "重复", "both": True},
                 links[0].copy()):
        links.append(edge)
        validate(rejected=True)
        links.pop()
    leaf = source["groups"][0]["items"][0]
    for value in (r"\\server\share", r"\begin{matrix}\\server\share\end{matrix}", "a\tb", "x" * 3201):
        leaf["detail"] = value
        validate(rejected=True)
    leaf["detail"] = "矩阵\n" + r"\[\begin{bmatrix}a&b\\c&d\\\alpha&\beta\end{bmatrix}\]"
    validate()
    leaf["name"] = "公式二"
    validate(warnings=1)
    leaf["name"] = source["groups"][0]["items"][1]["name"]
    validate(warnings=1)


def check_math_modes(tmp, browser):
    """Exercise the identical inline fragment in both document modes."""
    check(browser.is_absolute() and browser.is_file(), "请指定支持 --dump-dom 的 Chrome 或 Chromium 完整路径")
    fragment = (tmp / "study-inline.html").read_text(encoding="utf-8")
    probe = """
<script>
  for (const g of document.querySelectorAll('.dm-group:not([open]) > .dm-fork')) g.click();
  for (const id of ['A1','A2','A3']) document.querySelector('[data-entry="'+id+'"] .dm-line').click();
  document.querySelector('[data-part=read]').click();
  const card = id => document.querySelector('[data-entry="'+id+'"]');
  const matrix = card('A3').querySelector('math mtable');
  const rows = matrix?.querySelectorAll('mtr');
  const symbols = card('A3').querySelectorAll('math');
  if (!document.querySelector('.dm-tex-source') &&
      symbols.length >= 2 && Array.from(symbols).every(n => n.getBoundingClientRect().height > 0) &&
      rows?.length === 2 && rows[0].querySelectorAll('mtd').length === 2 &&
      rows[1].getBoundingClientRect().top > rows[0].getBoundingClientRect().top &&
      card('A1').querySelectorAll('math mtr').length >= 2 &&
      card('A2').querySelector('math mfrac') && card('A2').textContent.includes('∫')) {
    document.body.dataset.mathPassed = document.compatMode;
  }
</script>"""
    for mode, prefix in (("CSS1Compat", "<!doctype html>"), ("BackCompat", "")):
        page = tmp / (mode + ".html")
        page.write_text(prefix + '<meta charset="utf-8"><style>:root{--font-size-base:14px}</style>'
                        + fragment + probe, encoding="utf-8")
        result = subprocess.run(
            [str(browser), "--headless", "--disable-extensions", "--disable-background-networking",
             "--no-first-run", "--no-default-browser-check", "--window-size=1280,900",
             "--user-data-dir=" + str(tmp / ("profile-" + mode)), "--dump-dom", page.as_uri()],
            capture_output=True, timeout=35, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        check(result.stdout, "浏览器未返回页面内容，请使用支持 --headless --dump-dom 的 Chrome 或 Chromium")
        marker = f'data-math-passed="{mode}"'.encode()
        check(result.returncode == 0 and marker in result.stdout, f"{mode} 浏览器公式排版检查失败")


def self_test(demo=None, browser=None):
    check(sys.version_info >= (3, 9), "请使用 Python 3.9 或更高版本")
    for name in ("SKILL.md", "agents/openai.yaml", "references/data-schema.md", "references/interaction.md",
                 "references/discussion.md", "references/examples.md"):
        check((BASE / name).is_file(), f"缺少 {name}")
    expected = {"groups": 2, "items": 5, "buckets": 0}
    with TemporaryDirectory(prefix="decision-map-") as directory:
        tmp = Path(directory)
        check_inputs(tmp)
        for case in (EXAMPLE, STUDY):
            source = json.loads(case.read_text(encoding="utf-8"))
            check(run("validate_data.py", case) == expected, "示例应有 2 组 5 项")
            for mode in ("inline", "standalone"):
                target = tmp / (case.stem + "-" + mode + ".html")
                stats = run("build_map.py", case, target, "--" + mode)
                check(stats.pop("bytes") == target.stat().st_size and stats == expected, "构建统计与文件不一致")
                inspect_output(target, source, mode == "standalone")

        if browser is not None:
            check_math_modes(tmp, browser)
        offline = tmp / "study-standalone.html"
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
            "samples": ["example", "study"], "browser": "math_both_modes" if browser else "not_tested",
            "host": "not_tested"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--demo", type=Path, help="save a new offline demo outside the skill")
    parser.add_argument("--browser", type=Path, help="optional path to Chrome/Chromium supporting --dump-dom")
    args = parser.parse_args()
    try:
        print(json.dumps(self_test(args.demo, args.browser)))
    except FileExistsError:
        parser.error("演示文件已存在，请指定新文件名")
    except (OSError, ValueError, KeyError, subprocess.TimeoutExpired) as exc:
        parser.error(str(exc))
