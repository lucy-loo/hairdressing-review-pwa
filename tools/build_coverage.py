"""Rebuild the static question index from the hand-edited groups in points.txt.

Each row has representative question numbers (one per normalized stem),
a recall prompt and a short answer. Asterisks emphasize the tested term.
A slash starts a separate line for a comparison. Never modify questions.json.
"""
import json
import re
import unicodedata
from collections import Counter, defaultdict
from html import escape
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
SYMBOLS = {
    "care": ("drop", "blue"), "cut": ("scissors", "peach"),
    "brush": ("comb", "teal"), "perm": ("flask", "lilac"),
    "style": ("spark", "amber"), "shave": ("shield", "blue"),
    "massage": ("target", "peach"), "service": ("receipt", "teal")
}
# Link only when the additional material explains that specific prompt.
EXPLAIN = {
    176: "term-hair", 291: "odd-31", 134: "odd-1", 1: "odd-1",
    12: "odd-12", 121: "odd-121", 163: "odd-163", 244: "shampoo",
    158: "odd-158", 59: "odd-2", 98: "odd-98", 185: "odd-98",
    509: "term-lines", 14: "term-lines", 473: "term-lines",
    40: "odd-40", 21: "flat-cut", 38: "flat-cut",
    613: "flat-cut", 13: "graduation",
    4: "term-cutting", 125: "term-cutting", 347: "term-clipper",
    33: "term-headshapes", 229: "term-headshapes", 10: "term-headshapes",
    48: "term-shortcuts", 265: "term-shortcuts", 91: "term-shortcuts",
    165: "term-clipper",
    35: "brush-figure", 184: "brush-figure", 64: "brush-figure",
    66: "brush-figure", 364: "term-blowdry", 37: "term-blowdry",
    235: "term-blowdry", 396: "odd-146", 15: "odd-146",
    5: "term-perm", 27: "term-perm", 309: "term-perm",
    198: "odd-141", 46: "perm-diagram", 107: "perm-diagram",
    124: "odd-104", 195: "roller", 616: "roller", 239: "color", 472: "odd-74",
    88: "updo-guide", 196: "updo-guide", 150: "braid",
    3: "term-sketch", 174: "odd-3", 17: "strop",
    51: "term-shave", 76: "term-shave", 153: "shave-guide",
    115: "odd-115", 199: "odd-145", 246: "odd-145",
    149: "odd-55", 54: "odd-55", 236: "term-massage",
    161: "term-massage", 159: "term-massage", 197: "acupoints",
    19: "odd-78", 49: "odd-49", 173: "odd-49", 45: "prices", 57: "prices"
}
VERIFY = {
    1: 1, 163: 163, 12: 12, 65: 12, 59: 59, 510: 59, 58: 58, 158: 158,
    131: 131, 373: 131, 44: 44, 611: 611, 4: 4, 165: 605,
    396: 396, 37: 188, 5: 193, 87: 172, 198: 26, 141: 26, 27: 416,
    46: 27, 107: 27, 195: 195, 178: 178, 109: 168, 6: 346, 179: 179,
    30: 262, 199: 145, 236: 161, 161: 161, 197: 161, 94: 94, 128: 372
}
def normalize(s):
    return re.sub(r"[^\w\u4e00-\u9fff]+", "", unicodedata.normalize("NFKC",s).casefold())

def correct(q):
    return q["options"][ord(q["answer"]) - 65]

def icon(key):
    return f'<svg class="icon" aria-hidden="true"><use href="./icons/ui.svg#{key}"/></svg>'

def expand_terms(answer):
    return re.sub(r"\*([^*]+)\*", r"<strong>\1</strong>", escape(answer).replace("/", "<br>"))

def sources(ids):
    """Within a concept show all different questions, even when a single character changes the key."""
    same = defaultdict(list)
    for n in ids:
        q = bank[n]
        signature = (normalize(q['question']),q['type'],q['answer'],correct(q))
        same[signature].append(n)
    lines = []
    for (_,kind,code,answer), numbers in same.items():
        q = bank[numbers[0]]
        cls = ('right' if answer == '正确' else 'wrong') if kind == '判断' else ''
        refs = ''.join(f'<a href="./#q{n}" aria-label="查看第 {n} 题的选项">{n}</a>' for n in numbers)
        lines.append(f'  <div class="variant"><p>{escape(q["question"])}</p>'
                     f'<p class="key {cls}"><span>{kind} · 题库答案</span> {code}　{escape(answer)}</p>'
                     f'<div class="refs">原题 {refs}</div></div>')
    return '\n'.join(lines)

def point(topic, heads, title, answer):
    ids = sorted(n for head in heads for n in by_head[head])
    first = heads[0]
    aid = min(ids)
    additional = []
    if first in EXPLAIN:
        dest = EXPLAIN[first]
        assert f'id="{dest}"' in notes
        label = {
            'braid':'走位图', 'brush-figure':'梳刷图', 'flat-cut':'剪法图',
            'perm-diagram':'原理图', 'term-hair':'毛发结构图',
            'term-lines':'三条线图', 'term-headshapes':'头形脸形图',
            'term-clipper':'推法图', 'term-shortcuts':'短发图',
            'term-cutting':'剪法图解', 'term-blowdry':'吹风图',
            'term-perm':'烫染图', 'term-shave':'刀法图',
            'term-massage':'穴位图', 'term-sketch':'素描图'
        }.get(dest, '看解析')
        additional.append(f'<a class="point-info" href="./notes.html#{dest}">{label}</a>')
    if first in VERIFY:
        dest = 'check-' + str(VERIFY[first])
        assert f'id="{dest}"' in review
        additional.append(f'<a class="point-check" href="./review.html#{dest}">待核对</a>')
    return f'''<article class="coverage-point" id="point-{aid}" data-topic="{topic}" data-numbers="{','.join(map(str,ids))}">
<h4 class="point-stem">{escape(title)}</h4>
<p class="point-answer">{expand_terms(answer)}</p>
<div class="point-links">
  <details class="variants"><summary>对照原题<span>{len(ids)} 题</span></summary>
{sources(ids)}
  </details>
  <div class="extra">{''.join(additional)}</div>
</div>
</article>'''

def group(topic, label, parts):
    npoints = sum(len(items) for items in parts.values())
    nids = sum(len(by_head[n]) for items in parts.values() for heads,_,_ in items for n in heads)
    sign, color = SYMBOLS[topic]
    out = [f'''<details class="coverage-topic panel" id="group-{topic}">
<summary><span class="symbol {color}">{icon(sign)}</span>
<strong>{label}</strong><span class="group-count">{npoints} 个考点 · {nids} 题</span></summary>''']
    for name, items in parts.items():
        out.append(f'<section class="point-section"><h3>{escape(name)}</h3>')
        for heads,title,answer in items:
            out.append(point(topic, heads, title, answer))
        out.append('</section>')
    out.append('</details>')
    return '\n'.join(out)

original = json.loads((ROOT/'questions.json').read_text())
bank = {q["number"]:q for q in original}
assert len(original) == 1000 and sorted(bank)==list(range(1,1001))
assert Counter(q["type"] for q in original) == {"单选":800, "判断":200}
by_stem = defaultdict(list)
for n,q in bank.items():
    by_stem[normalize(q["question"])].append(n)
by_head = {min(ids):ids for ids in by_stem.values()}
assert len(by_head)==513
notes = (ROOT/'notes.html').read_text()
review = (ROOT/'review.html').read_text()
topics = {}
titles = {}
used = {}
# A completed fill-in and its positive judgement must belong to one card.
completed = defaultdict(list)
for row in (TOOLS/'points.txt').read_text().splitlines():
    if not row.strip():
        continue
    if row.startswith('# '):
        topic, label = row[2:].split(' ',1)
        topics[topic] = (label,{})
    elif row.startswith('## '):
        part = row[3:]
        topics[topic][1][part] = []
    else:
        ids, question, answer = row.split('|')
        heads = list(map(int, ids.split()))
        assert normalize(question) not in titles, question
        assert answer.count('*') % 2 == 0, answer
        titles[normalize(question)] = heads
        for head in heads:
            assert head in by_head and head not in used, head
            used[head] = question
            for n in by_head[head]:
                q = bank[n]
                if q['type']=='判断' and correct(q)=='错误':
                    continue
                full = re.sub(r'[(（]\s*[）)]|_{2,}',correct(q),q['question']) if q['type']=='单选' else q['question']
                completed[normalize(full)].append(head)
        topics[topic][1][part].append((heads,question,answer))
assert set(used)==set(by_head),sorted(set(by_head)-set(used))
assert set(topics)==set(SYMBOLS)
assert (EXPLAIN.keys() | VERIFY.keys()) <= {v[0] for v in titles.values()}
assert all(len({used[i] for i in stem_ids})==1 for stem_ids in completed.values())
print('不同挖空或正向判断还原后相同的题干组',sum(len(set(v))>1 for v in completed.values()))
body = '\n'.join(group(topic,*content) for topic,content in topics.items())
assert body.count("<strong>") == body.count("</strong>")
assert "<<" not in body
assert sorted(map(int,re.findall(r'href="\./#q(\d+)"',body))) == list(range(1,1001))
path = ROOT/'coverage.html'
html = path.read_text()
start, end = '<!-- BEGIN POINTS -->', '<!-- END POINTS -->'
before,after = html.split(start)[0],html.split(end)[1]
assert html.count(start)==html.count(end)==1
before, changes = re.subn(r'<b>\d+</b> 个考点',f'<b>{len(titles)}</b> 个考点',before)
assert changes==1
path.write_text(before+start+'\n'+body+'\n    '+end+after)
print(len(original),'道原题 →',len(used),'种题干 →',len(titles),'条问答，题号逐一覆盖')

