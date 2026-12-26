from lxml import html
from pathlib import Path
from urllib.parse import urlsplit,unquote
from collections import Counter,defaultdict
import sys
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[2];pages={p.name:html.parse(str(p)).getroot() for p in root.glob('*.html') if not p.name.startswith('_audit')}
issues=defaultdict(list);ext=set();n=0;redirects=[]
for file,doc in sorted(pages.items()):
 if doc.xpath('//meta[translate(@http-equiv,"REFSH","refsh")="refresh"]'):redirects.append(file)
 ids=Counter(doc.xpath('//*[@id]/@id'));dup=[k for k,v in ids.items() if v>1]
 if dup:issues[file].append(('dup ids',dup))
 if len(doc.xpath('//h1'))!=1 and file not in redirects:issues[file].append(('h1 count',len(doc.xpath('//h1'))))
 if not doc.xpath('//meta[@name="viewport"]') and file not in redirects:issues[file].append(('missing viewport',''))
 for el in doc.xpath('//*[@href or @src or @poster]'):
  for att in ('href','src','poster'):
   raw=el.get(att)
   if not raw:continue
   u=urlsplit(raw)
   if u.scheme in ('https','http'):
    if 'sudo-carlos.github.io/lasci-website/' not in raw:ext.add(raw)
    continue
   if u.scheme or raw.startswith('//'):continue
   n+=1;path=unquote(u.path) or file
   target=(root/path)
   if not target.is_file() and not target.is_dir():issues[file].append(('broken local',raw))
   elif u.fragment and target.name in pages and not pages[target.name].xpath('//*[@id=$a]',a=unquote(u.fragment)):issues[file].append(('missing fragment',raw))
 for im in doc.xpath('//img[not(@alt)]'):issues[file].append(('missing alt',im.get('src')))
 for x in doc.xpath('//button|//input|//select|//textarea|//iframe|//canvas'):
  tag=x.tag;label=x.get('aria-label') or x.get('title') or (x.get('id') and doc.xpath('//label[@for=$id]',id=x.get('id'))) or x.get('aria-labelledby') or (tag=='button' and ''.join(x.itertext()).strip()) or x.get('type')=='hidden'
  if not label:issues[file].append(('unlabelled '+tag,x.get('id'),x.get('class')))
 for x in doc.xpath('//*[@data-pt and @data-en]'):
  if not x.get('data-pt').strip() or not x.get('data-en').strip():issues[file].append(('empty translation',x.tag,x.get('id')))
  if any(c.tag in ('a','button','input','img','svg','math','sub','sup','strong','em') for c in x if isinstance(c.tag,str)):issues[file].append(('translation replaces markup',x.tag,x.get('class'),x.get('data-pt')[:60]))
 for anchor in doc.xpath('//a[@href]'): 
  if not ''.join(anchor.itertext()).strip() and not anchor.get('aria-label') and not anchor.xpath('.//img[@alt and @alt!=""]|.//svg[@aria-label]'):issues[file].append(('unnamed link',anchor.get('href')))
 for el in doc.xpath('//a[@target="_blank"]'):
  if 'noopener' not in (el.get('rel') or ''):issues[file].append(('missing noopener',el.get('href')))
print('Pages:',len(pages),'redirects:',redirects,'local references:',n,'external URLs:',len(ext))
for f,x in issues.items():print(f,len(x),x[:20])
# Responsive srcset assets, including original high-resolution fallback.
srcset_count=0
for file,doc in pages.items():
 for raw in doc.xpath('//*[@srcset]/@srcset'):
  for candidate in raw.split(','):
   v=candidate.strip().split()[0]
   u=urlsplit(v)
   if not u.scheme and not (root/unquote(u.path)).is_file():issues[file].append(('broken srcset',v))
   srcset_count+=1
print('Responsive image candidates:',srcset_count)
assert not issues,dict(issues)
print('PASS: internal references, HTML IDs, controls, image alternatives and bilingual attributes.')
