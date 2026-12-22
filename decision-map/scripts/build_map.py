"""Build a Codex fragment or a self-contained, offline decision map."""
import argparse
import base64
import hashlib
import html
import json
from pathlib import Path
import re
from string import Template
import sys

sys.dont_write_bytecode = True
BASE=Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE / "scripts"))
from validate_data import Invalid, load, need, warn_titles

def display_data(payload):
    """Accept old inputs without embedding old prompts or proposed actions."""
    def group(g):
        if "children" in g:
            return dict(g, children=[group(child) for child in g["children"]])
        items=[{k:v for k,v in item.items() if k not in ("actions","topics","advice")}
               for item in g["items"]]
        return dict(g, items=items)

    clean={k:v for k,v in payload.items() if k not in ("context","tasks","topics","actions")}
    clean["groups"]=[group(g) for g in payload["groups"]]
    return clean

def build(payload, *, reader=False):
    template=(BASE/"assets"/"decision-map.html").read_text(encoding="utf-8")
    need(template.count("__MAP_DATA__")==1 and "__MAP_ID__" in template,"template","模板占位符缺失")
    need(template.count("__MAP_BRANCHES__")==1,"template","分支脚本占位符缺失")
    branches=(BASE/"assets"/"branches.js").read_text(encoding="utf-8")
    need(template.count("__MAP_SCREEN__")==1,"template","全屏脚本占位符缺失")
    screen=(BASE/"assets"/"fullscreen.js").read_text(encoding="utf-8")
    need(template.count("__MAP_DISPLAY_HOST__")==1,"template","显示模式占位符缺失")
    template=template.replace("__MAP_DISPLAY_HOST__", "null" if reader else "window.openai")
    template=template.replace("__MAP_BRANCHES__",branches.rstrip()).replace("__MAP_SCREEN__",screen.rstrip())
    raw=json.dumps(display_data(payload), ensure_ascii=False, sort_keys=True, separators=(",",":"), allow_nan=False)
    assets=BASE/"assets"
    for key,file in (("MATH","math.js"),("RELATIONS","relations.js")):
        marker=f"__MAP_{key}__"
        need(template.count(marker)==1,"template","缺少组件占位符")
        template=template.replace(marker,(assets/file).read_text(encoding="utf-8").rstrip())
    engine,styles="var temml=null;",""
    if any(mark in raw for mark in ("$",r"\\(",r"\\[",r"\\begin{")):
        vendor=assets/"temml"
        license_text=(vendor/"LICENSE").read_text(encoding="utf-8")
        engine="/* Temml 0.14.1\n"+license_text+"*/\n"+(vendor/"temml.min.js").read_text(encoding="utf-8")
        styles=(vendor/"temml.css").read_text(encoding="utf-8")
        need("</script" not in engine.lower() and "</style" not in styles.lower(),"template","公式组件格式异常")
    template=template.replace("__MAP_TEX_ENGINE__",engine).replace("__MAP_TEX_STYLE__",styles)
    # Encode markup-sensitive text as JSON escapes, never as executable markup.
    safe=raw.replace("&",r"\u0026").replace("<",r"\u003c").replace(">",r"\u003e")
    token="dm-"+hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]
    fragment=template.replace("__MAP_ID__",token).replace("__MAP_DATA__",safe)
    out=fragment.encode("utf-8")
    need(len(out)<1_000_000,"fragment","体积超过限制，请拆分")
    return out

def standalone_page(payload):
    """Embed the same map in a local document. Only its static script may run."""
    fragment=build(payload, reader=True).decode("utf-8")
    scripts=re.findall(r"<script>(.*?)</script>",fragment,re.S)
    need(len(scripts)==1,"template","需要一段独立的交互脚本")
    digest=base64.b64encode(hashlib.sha256(scripts[0].encode("utf-8")).digest()).decode("ascii")
    template=Template((BASE/"assets"/"reader.html").read_text(encoding="utf-8"))
    page=template.substitute(title=html.escape(payload["title"]), digest=digest, fragment=fragment)
    return page.encode("utf-8")

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("input",help="JSON file, or - for standard input")
    p.add_argument("output",type=Path,help="new lower-case-hyphenated .html file")
    mode=p.add_mutually_exclusive_group()
    mode.add_argument("--standalone",action="store_true",help="offline HTML with built-in styles and scripts")
    mode.add_argument("--inline",action="store_true",help="fragment for a compatible visualize host (default)")
    # Accept v1.5 commands without requiring or executing an external renderer.
    mode.add_argument("--reader",metavar="RENDER_PY",help=argparse.SUPPRESS)
    args=p.parse_args()
    try:
        obj,stats=load(args.input)
        warn_titles(obj)
        target=args.output
        need(re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*\.html',target.name),"output","使用小写英文和连字符命名的 .html 文件")
        need(BASE not in target.resolve().parents,"output","请将输出放在技能目录以外")
        data=standalone_page(obj) if args.standalone or args.reader is not None else build(obj)
        with target.open("xb") as stream:
            stream.write(data)
        print(json.dumps(dict(stats,bytes=len(data))))
    except FileExistsError:
        p.error("输出已存在，请选用新文件名")
    except Invalid as exc:
        p.error(str(exc))
    except (OSError,ValueError,KeyError,RecursionError):
        p.error("请检查模板、数据及输出目录是否存在并可用")

if __name__=="__main__":
    main()
