#!/usr/bin/env python3
"""Check all CFD Studio static/dynamic translation pairs against shipped dictionaries.

Usage: python tools/check-cfd-i18n.py [dist] [--json]
Recognizes paired HTML data-* attributes, and JS literal tr/t/format pairs,
literal locale arrays [pt,en], and literal objects {pt: ..., en: ...}.
"""
from pathlib import Path
from html.parser import HTMLParser
from collections import defaultdict
import argparse, json, re

LANGS=('de','es','fr','ja','zh')
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.pairs=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        for k in ('data-','data-aria-','data-alt-','data-title-','data-placeholder-','data-page-title-'):
            if k+'pt' in a and k+'en' in a:
                self.pairs.append((a[k+'pt'],a[k+'en']))

# String literals can contain escaped quotes and Unicode. We intentionally do
# not treat template literals with substitutions as dictionary source strings.
STR=r"""(?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")"""
def unquote(s):
    q=s[0]
    if q=='"':
        try:return json.loads(s)
        except json.JSONDecodeError:pass
    body=s[1:-1]
    def convert(m):
        code=m.group(1)
        if code.startswith('u') and len(code)==5:return chr(int(code[1:],16))
        if code.startswith('x') and len(code)==3:return chr(int(code[1:],16))
        return {'n':'\n','r':'\r','t':'\t','b':'\b','f':'\f'}.get(code,code)
    return re.sub(r'\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)',convert,body)
def js_pairs(source,literal_arrays=True):
    patterns=[
      rf'\b(?:tr|t|format)\(\s*({STR})\s*,\s*({STR})',
      rf'\[\s*({STR})\s*,\s*({STR})\s*\]',
      rf'\{{\s*pt\s*:\s*({STR})\s*,\s*en\s*:\s*({STR})\s*[,}}]'
    ]
    for pattern in patterns if literal_arrays else patterns[:1]:
        for m in re.finditer(pattern,source):
            yield unquote(m[1]),unquote(m[2])

def check(root):
    pairs=defaultdict(set)
    page=root/'cfd-studio.html'
    if not page.is_file():
        raise SystemExit(f'No CFD Studio template at {page}')
    parser=Page();parser.feed(page.read_text())
    for pt,en in parser.pairs:pairs[en].add(pt)
    for source in (root/'cfd-studio.js',root/'cfd-studio-render.js',root/'cfd-studio-analysis.js'):
        if source.is_file():
            for pt,en in js_pairs(source.read_text(), source.name!='cfd-studio-analysis.js'):pairs[en].add(pt)
    dictionaries={l:json.loads((root/'locales'/f'{l}.json').read_text()) for l in LANGS}
    missing={}
    mismatches=[]
    for en,pts in sorted(pairs.items()):
        if pts=={en}:continue
        absent=[l for l,d in dictionaries.items() if en not in d]
        if absent:missing[en]={'pt':sorted(pts),'languages':absent}
        expected=sorted(re.findall(r'\{\d+\}',en))
        for l,d in dictionaries.items():
            if en in d and sorted(re.findall(r'\{\d+\}',d[en]))!=expected:
                mismatches.append((l,en,d[en]))
    return pairs,missing,mismatches

if __name__=='__main__':
    pa=argparse.ArgumentParser();pa.add_argument('root',type=Path,nargs='?',default=Path('dist'));pa.add_argument('--json',action='store_true');a=pa.parse_args()
    pairs,missing,mismatches=check(a.root)
    if a.json:print(json.dumps({'missing':missing,'placeholder_mismatches':mismatches},ensure_ascii=False,indent=2))
    else:
        for en,v in missing.items():print(f'{en}\t{" | ".join(v["pt"])}\t{",".join(v["languages"])}')
        for item in mismatches:print('PLACEHOLDER MISMATCH',item)
        print(f'{len(pairs)} pairs, {len(missing)} missing English keys, {len(mismatches)} placeholder mismatches')
    raise SystemExit(bool(missing or mismatches))
