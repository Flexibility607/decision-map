"""Validate a decision map locally. Never echo rejected field contents."""
import argparse
import json
import math
from pathlib import Path
import re
import sys

ID = re.compile(r"[A-Za-z][A-Za-z0-9_-]{0,23}\Z")
# Heuristics only. The author must also review identifying names, paths and metadata.
PRIVATE = re.compile(
    r"(?i)(?:[a-z]:[\\/]|\\\\[^\\\s]+\\|/(?:users|home|private|mnt|var|etc|root)/|~[/\\]|file://|"
    r"https?://|mailto:|[\w.+-]+@[\w.-]+\.\w+|(?<!\d)1[3-9]\d{9}(?!\d)|"
    r"S-1-5-\d+-\d+-|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|"
    r"\bsk-[a-z0-9_-]{12,}|bearer\s+\S{8,}|(?:password|api[_-]?key|access[_-]?token|secret)\s*[:=])"
)
BAD_CHAR = re.compile(r'[\x00-\x1f\x7f\u2028\u2029\u202a-\u202e\u2066-\u2069\ud800-\udfff]')
MAX_INPUT = 700_000
# A TeX row break such as the one in "a&b\\c&d\end{matrix}" can look like
# a network path. Only disambiguate row separators inside math environments.
ARRAY = re.compile(r"\\begin\{((?:[bpvVB]?matrix|cases|array|align(?:ed|at)?|gather(?:ed)?|split|smallmatrix)\*?)\}.*?\\end\{\1\}",re.S)
ROW = re.compile(r"\\\\(?=\\|[^\\\s]*(?:&|\\(?:end|frac|sqrt|text|begin|mathbf|mathrm)\{|\\\\))")

class Invalid(ValueError):
    pass

def need(ok, where, reason):
    if not ok:
        raise Invalid(f"{where} · {reason}")

def exact(obj, keys, required, where):
    need(isinstance(obj, dict), where, "应为对象")
    need(not set(obj).difference(keys.split()), where, "遇到未允许字段")
    need(set(required.split()).issubset(obj), where, "缺少必填字段")

def txt(val, where, limit=100, *, lines=False):
    need(isinstance(val, str) and 0 < len(val) <= limit and val == val.strip(), where, f"需填写 1 至 {limit} 个字符，首尾无空格")
    checked=val.replace("\r\n","\n").replace("\n"," ") if lines else val
    need(not BAD_CHAR.search(checked), where, "不接受控制字符或意外换行，请检查 JSON 中的 LaTeX 反斜杠")
    if "\\\\" in checked and "\\begin{" in checked:
        checked=ARRAY.sub(lambda m:ROW.sub(" ",m[0]),checked)
    need(not PRIVATE.search(checked), where, "检测到潜在身份信息、路径、链接或凭据，请先脱敏")

INLINE_TERM = re.compile(r"\\\(.+?\\\)|(?<!\\)\$(?!\$)[^$\n]+(?<!\\)\$(?!\$)")

def heading(val,where,width):
    # Keep visible titles short without counting TeX delimiters as prose.
    if isinstance(val,str) and INLINE_TERM.search(val):
        txt(val,where,width*4+16)
        need(len(INLINE_TERM.sub("xx",val))<=width,where,"请缩短标题，将推导放在详情中")
    else:
        txt(val,where,width)

def strings(vals, where, count, width):
    need(isinstance(vals, list) and 1 <= len(vals) <= count, where, f"需要 1 至 {count} 个选项")
    for i, s in enumerate(vals):
        txt(s, f"{where}[{i}]", width)
    need(len(set(vals)) == len(vals), where, "存在重复选项")

def number(val, where):
    need(type(val) in (int, float) and 0 <= val <= 10**15 and math.isfinite(val), where, "需要非负有限数字")

def ident(val, where):
    txt(val, where, 24)
    need(ID.fullmatch(val) and val not in ('constructor','prototype','toString','valueOf','hasOwnProperty'), where, "请使用字母开头的稳定短编号")

def validate(d):
    exact(d, "version key title question subtitle background root facts criteria metric groups first topics tasks actions omit context relations", "version key title root groups", "$")
    need(d.get("context", "side") in ("main", "side"), "context", "仅可使用 main 或 side")
    need(type(d["version"]) is int and d["version"] == 1, "version", "版本应为整数 1")
    ident(d["key"], "key")
    heading(d["title"], "title", 48)
    heading(d["root"], "root", 14)
    if "question" in d: txt(d["question"],"question",120)
    if "subtitle" in d: txt(d["subtitle"],"subtitle",96)
    if "background" in d: txt(d["background"],"background",1600,lines=True)
    if "omit" in d: txt(d["omit"], "omit", 40)
    if "facts" in d: strings(d["facts"], "facts", 4, 24)
    if "criteria" in d: strings(d["criteria"], "criteria", 8, 18)
    if "topics" in d: strings(d["topics"], "topics", 8, 16)
    if "tasks" in d: strings(d["tasks"], "tasks", 6, 18)
    if "actions" in d: strings(d["actions"], "actions", 6, 14)
    metric = d.get("metric")
    if "metric" in d:
        exact(metric,"label unit divisor digits projection","label unit","metric")
        txt(metric["label"],"metric.label",16)
        txt(metric["unit"],"metric.unit",8)
        divisor = metric.get("divisor", 1)
        number(divisor,"metric.divisor")
        need(divisor >= 1,"metric.divisor","除数至少为 1")
        digits = metric.get("digits",2)
        need(type(digits) is int and 0 <= digits <= 4, "metric.digits","保留 0 至 4 位小数")
        if "projection" in metric:
            p=metric["projection"]
            exact(p,"label start sign","label start sign","projection")
            txt(p["label"],"projection.label",18)
            number(p["start"],"projection.start")
            need(type(p["sign"]) is int and p["sign"] in [-1,1],"projection.sign","使用 1 或 -1")
    ids=set()
    terminals=set()
    buckets={}
    leaves={}
    used_criteria=set()

    def register(obj, pos):
        ident(obj["id"], pos+".id")
        need(obj["id"] not in ids, pos+".id", "检测到重复编号")
        ids.add(obj["id"])

    def visit(gs, pos, depth):
        need(depth <= 4 and isinstance(gs,list) and 1 <= len(gs) <= 16, pos, "同级 1 至 16 组，最多四层分类")
        for i, g in enumerate(gs):
            gp=f"{pos}[{i}]"
            exact(g,"id name note items children batch overview","id name",gp)
            register(g,gp)
            heading(g["name"],gp+".name",14)
            if "note" in g: txt(g["note"],gp+".note",110)
            if "overview" in g: txt(g["overview"],gp+".overview",12)
            need(("items" in g) != ("children" in g), gp, "items 与 children 需二选一")
            if "children" in g:
                need("batch" not in g,gp,"仅末级组允许整组选取")
                visit(g["children"],gp+".children",depth+1)
                continue
            terminals.add(g["id"])
            need(type(g.get("batch",False)) is bool,gp+".batch","需要布尔值")
            need(isinstance(g["items"],list) and 1<=len(g["items"])<=24,gp,"每组应有 1 至 24 个项目")
            for j,it in enumerate(g["items"]):
                ip=f"{gp}.items[{j}]"
                exact(it,"id name brief detail impact advice status value attributes requires conflicts amount bucket actions topics","id name brief",ip)
                register(it,ip)
                leaves[it["id"]]=(it,ip)
                heading(it["name"],ip+".name",36)
                for k,n in (("brief",160),("detail",3200),("impact",240),("advice",140),("value",64)):
                    if k in it: txt(it[k],ip+"."+k,n,lines=(k=="detail"))
                if "status" in it:
                    need(it["status"] in ("known","estimate","unknown"),ip,"status 取 known、estimate 或 unknown")
                if "attributes" in it:
                    attrs=it["attributes"]
                    need(isinstance(attrs,dict) and attrs and set(attrs).issubset(d.get("criteria",[])),
                         ip+".attributes","需要非空对象，键名须来自 criteria")
                    for value in attrs.values():
                        txt(value,ip+".attributes",320,lines=True)
                    used_criteria.update(attrs)
                for field in ("requires","conflicts"):
                    if field in it:
                        strings(it[field],ip+"."+field,199,24)
                        for ref in it[field]:
                            ident(ref,ip+"."+field)
                if "actions" in it: strings(it["actions"],ip+".actions",6,14)
                if "topics" in it: strings(it["topics"],ip+".topics",4,22)
                if "bucket" in it:
                    ident(it["bucket"],ip+".bucket")
                    need("amount" in it,ip,"bucket 需要 amount")
                if "amount" in it:
                    need(metric is not None and it.get("status") in ("known","estimate"),ip,"计量需要 metric 及 known 或 estimate 状态")
                    number(it["amount"],ip+".amount")
                    key=("shared",it["bucket"]) if "bucket" in it else ("item",it["id"])
                    need(buckets.setdefault(key,it["amount"])==it["amount"],ip,"同一计量对象的数值不一致")
    visit(d["groups"],"groups",1)
    links=d.get("relations",[])
    need(isinstance(links,list) and len(links)<=200,"relations","需要一个不超过 200 条关系的列表")
    seen=set()
    for i,edge in enumerate(links):
        pos=f"relations[{i}]"
        exact(edge,"from to label both","from to label",pos)
        a,b=edge["from"],edge["to"]
        ident(a,pos+".from")
        ident(b,pos+".to")
        need(a in ids and b in ids and a!=b,pos,"端点须为两个不同的分组或条目编号")
        txt(edge["label"],pos+".label",12)
        need(type(edge.get("both",False)) is bool,pos+".both","需要布尔值")
        pairs={(a,b),(b,a)} if edge.get("both") else {(a,b)}
        need(not seen.intersection(pairs),pos,"同方向的关系请合并成一个短语")
        seen.update(pairs)
    leaf_count=len(leaves)
    need(leaf_count<=200,"groups","最多 200 个项目，请按主题拆分")
    need(used_criteria==set(d.get("criteria",[])),"criteria","每个维度至少要有一项说明，没有资料的维度可省略")
    for key,(item,pos) in leaves.items():
        for field in ("requires","conflicts"):
            for ref in item.get(field,[]):
                need(ref in leaves and ref!=key,pos+"."+field,"应引用其他条目的编号")
                if field=="requires":
                    need(ref not in item.get("conflicts",[]) and key not in leaves[ref][0].get("conflicts",[]),
                         pos+".requires","前置项与互斥项矛盾")
    if "first" in d:
        ident(d["first"],"first")
        need(d["first"] in terminals,"first","需要末级分类编号")
    need(metric is None or buckets,"metric","无可加指标时请省略 metric")
    total=sum(buckets.values())
    need(total<=2**53-1,"metric","总数超出精确整数范围，请转换计量单位")
    return {"groups":len(ids)-leaf_count, "items":leaf_count, "buckets":len(buckets)}

def title_warnings(data):
    """Flag vague or indistinguishable headings without breaking old inputs."""
    vague={"概述","简介","基础","基本原理","其他","其它","注意事项","补充","相关内容","核心内容",
           "详情","方法","总结","结论","知识点","优缺点","解决方案","问题分析","说明","公式","原理","例题","概念"}
    def generic(key):
        return key in vague or re.fullmatch(
            r"(?:方案|选项|方法|标题|问题|知识点|内容|情况|要点|部分|公式|例题|概念|结论|步骤)[一二三四五六七八九十a-z0-9]+",key)
    def inspect(nodes,path):
        seen=set()
        for i,node in enumerate(nodes):
            key=re.sub(r"\s+","",node["name"]).casefold().strip("。，.：: ")
            pos=f"{path}[{i}]"
            if generic(key):
                yield pos+".name 含义过宽，请点明对象和区别"
            elif key in seen:
                yield pos+".name 与同级标题重复，请说明区别"
            seen.add(key)
            for field in ("children","items"):
                if field in node:
                    yield from inspect(node[field],pos+"."+field)
    for field in ("title","root"):
        if generic(data[field].casefold()):
            yield field+" 请点明本图主题"
    yield from inspect(data["groups"],"groups")

def warn_titles(data):
    for note in title_warnings(data):
        print("标题提示 · "+note,file=sys.stderr)

def unique_object(pairs):
    o=dict(pairs)
    if len(o)!=len(pairs):
        raise Invalid("JSON 中有重复键")
    return o

def load(source):
    data = sys.stdin.buffer.read(MAX_INPUT+1) if source=="-" else Path(source).read_bytes()
    need(len(data)<=MAX_INPUT,"$","输入过大，请拆分")
    try:
        obj=json.loads(data.decode("utf-8-sig"),object_pairs_hook=unique_object)
    except (UnicodeError, json.JSONDecodeError,RecursionError) as exc:
        raise Invalid("输入必须为有效 UTF-8 JSON") from exc
    return obj,validate(obj)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input",help="JSON file, or - for standard input")
    args=parser.parse_args()
    try:
        data,stats=load(args.input)
        warn_titles(data)
        print(json.dumps(stats))
    except Invalid as exc:
        parser.error(str(exc))
    except (OSError,ValueError,RecursionError):
        parser.error("无法读取或转换输入，请检查路径与数据格式")

if __name__=="__main__":
    main()
