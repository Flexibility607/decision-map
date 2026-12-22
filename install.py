"""Install decision-map from a checked-out repository or unpacked release. No downloads."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

SOURCE = Path(__file__).resolve().parent / "decision-map"
# Only distribute the skill, never local examples, logs, caches or repository files.
FILES = (
    "SKILL.md", "agents/openai.yaml",
    "assets/branches.js", "assets/decision-map.html", "assets/fullscreen.js", "assets/reader.html",
    "assets/math.js", "assets/relations.js", "assets/temml/temml.min.js", "assets/temml/temml.css",
    "assets/temml/LICENSE", "references/study.json",
    "references/data-schema.md", "references/discussion.md", "references/example.json",
    "references/examples.md", "references/interaction.md",
    "scripts/build_map.py", "scripts/self_test.py", "scripts/validate_data.py",
)


def check_tree(root):
    if root.is_symlink() or not root.is_dir():
        raise ValueError(f"请核对目录 {root}")
    for name in FILES:
        file = root / name
        if not file.is_file() or file.is_symlink() or file.resolve() != root.resolve() / name:
            raise ValueError(f"缺少文件或存在链接 {file}")


def test(root):
    command = [sys.executable, "-I", "-S", "-B", "-X", "utf8", str(root / "scripts" / "self_test.py")]
    result = subprocess.run(command, capture_output=True, timeout=90)
    if result.returncode:
        raise ValueError("自测失败\n" + result.stderr.decode("utf-8", errors="replace").strip())
    report = json.loads(result.stdout)
    if report.get("status") != "PASS":
        raise ValueError("未获得自测通过结果")
    return report


def install(target):
    check_tree(SOURCE)
    if target.exists() or target.is_symlink():
        check_tree(target)
        if any((target / f).read_bytes() != (SOURCE / f).read_bytes() for f in FILES):
            raise ValueError(f"已有不同版本或本地修改，未覆盖。请先核对并备份 {target}")
        action = "unchanged"
    else:
        target.parent.mkdir(exist_ok=True, parents=True)
        with TemporaryDirectory(prefix=".dm-", dir=target.parent) as work:
            staged = Path(work) / SOURCE.name
            for name in FILES:
                output = staged / name
                output.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(SOURCE / name, output)
            test(staged)
            if target.exists() or target.is_symlink():
                raise ValueError("安装期间目标已存在，未覆盖")
            staged.rename(target)
        action = "installed"
    check_tree(target)
    print(json.dumps(dict(test(target), action=action, skill=str(target / "SKILL.md")), ensure_ascii=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", type=Path, help="install into this project's .agents/skills directory only")
    args = parser.parse_args()
    if sys.version_info < (3, 9):
        parser.error("请使用 Python 3.9 或更高版本")
    if args.project is not None:
        if not args.project.is_dir():
            parser.error("请指定现有项目目录")
        home = args.project.resolve() / ".agents"
    else:
        home = Path(os.environ.get("CODEX_HOME") or (Path.home() / ".codex")).expanduser()
        if not home.is_absolute():
            parser.error("请使用绝对路径设置 CODEX_HOME")
    try:
        install(home / "skills" / SOURCE.name)
    except (OSError, ValueError, subprocess.TimeoutExpired) as exc:
        parser.error(str(exc))
