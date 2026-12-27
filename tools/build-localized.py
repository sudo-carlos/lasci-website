#!/usr/bin/env python3
"""Generate immutable, crawlable language URLs and metadata from the canonical LaSCI HTML.
Standard library only. Run after editing HTML or dictionaries:
  python3 tools/build-localized.py .                 # public repo root
  python3 tools/build-localized.py dist --private    # owner-only preview
Use --output to emit a separate HTML/sitemap tree; assets remain shared at root.
"""
from pathlib import Path
from html.parser import HTMLParser
import argparse, html, json, re
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

PUBLIC='https://sudo-carlos.github.io/lasci-website/'
LANGS={'pt':('pt-BR','pt_BR','Português (Brasil)'), 'en':('en-US','en_US','English (US)'), 'fr':('fr','fr_FR','Français'), 'es':('es','es_ES','Español'), 'de':('de','de_DE','Deutsch'), 'zh':('zh-Hans','zh_CN','简体中文'), 'ja':('ja','ja_JP','日本語')}
REDIRECTS={'colaboradores.html','professores.html'}
VOID=set('area base br col embed hr img input link meta param source track wbr'.split())
DEFAULT_IMAGE=('images/collection/impinging-jet.jpg',960,540)
IMAGES={
 'cfd-studio.html':('images/cfd-studio-social.png',1200,630),
 'cfd-multifasico-turbulencia.html':('images/collection/pipe-design.jpg',960,540),
 'erosao-desgaste-dutos.html':('images/collection/elbow-collisions.jpg',960,540),
 'scientific-machine-learning.html':('images/collection/pinn-architecture.webp',2400,1077),
 'energia-sustentabilidade-renovaveis.html':('images/collection/francis-hydraulic-passage.webp',891,623),
 'infraestrutura.html':('images/infraestrutura/workstation.jpg',1280,960),
 'uso-do-laboratorio.html':('images/infraestrutura/workstation.jpg',1280,960),
 'jogo-nereida.html':('images/nereida-social.png',1200,630)}
GAME_DESC={'pt':'Nereida: uma aventura de mecânica dos fluidos e CFD do LaSCI. Explore a estação de pesquisa e resolva 12 capítulos de desafios científicos.','en':'Nereida: a LaSCI fluid mechanics and CFD adventure. Explore the research station and solve scientific puzzles across 12 chapters.','fr':'Nereida : une aventure du LaSCI en mécanique des fluides et CFD. Explorez la station de recherche et résolvez des défis scientifiques en 12 chapitres.','es':'Nereida: una aventura del LaSCI de mecánica de fluidos y CFD. Explora la estación de investigación y resuelve retos científicos en 12 capítulos.','de':'Nereida: ein LaSCI-Abenteuer zu Strömungsmechanik und CFD. Erkunde die Forschungsstation und löse wissenschaftliche Rätsel in 12 Kapiteln.','zh':'Nereida 是 LaSCI 的流体力学与 CFD 冒险游戏。探索研究站，在 12 个章节中解决科学谜题。','ja':'NereidaはLaSCIの流体力学・CFDアドベンチャー。研究ステーションを探索し、12章の科学パズルに挑戦しましょう。'}
AMERICAN={'colour':'color','colours':'colors','colouring':'coloring','visualisation':'visualization','visualisations':'visualizations','normalised':'normalized','normalisation':'normalization','optimisation':'optimization','optimised':'optimized','modelling':'modeling','modelled':'modeled','behaviour':'behavior','behaviours':'behaviors','centre':'center','centres':'centers','centred':'centered','metre':'meter','metres':'meters','litre':'liter','litres':'liters','catalogue':'catalog','aluminium':'aluminum','analyse':'analyze','analysed':'analyzed','rigour':'rigor','organisation':'organization','organised':'organized','favour':'favor','favours':'favors'}

def english(s):
 def word(m):
  w=m.group();r=AMERICAN.get(w.lower(),w)
  return r[:1].upper()+r[1:] if w[0].isupper() else r
 return re.sub(r'\b[A-Za-z]+\b',word,s)
def route(lang,page):return (lang+'/' if lang else '')+('' if page=='index.html' else page)
def esc(s):return html.escape(str(s),quote=True)
def attr(raw,name,value):
 q=re.compile(r'(?<![\w:-])'+re.escape(name)+r'\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)',re.I)
 if q.search(raw):return q.sub(lambda m:name+'="'+esc(value)+'"',raw,count=1)
 return raw[:raw.rfind('>')].rstrip('/')+' '+name+'="'+esc(value)+'"'+('/>' if raw.endswith('/>') else '>')
def trim(s,limit=175):
 s=' '.join(s.split())
 if len(s)<=limit:return s
 first=re.split(r'(?<=[.!?。！？])\s+',s)[0]
 if 65<=len(first)<=limit:return first
 candidate=s[:limit+1].rsplit(' ',1)[0]
 return (candidate if len(candidate)>limit*.65 else s[:limit]).rstrip('.,;:')+'…'

class Translator(HTMLParser):
 """Source-preserving HTML translation: leaves SVG/MathML and JS untouched."""
 def __init__(self,source,lang,dicts,pages,page):
  super().__init__(convert_charrefs=False);self.source=source;self.lang=lang;self.dicts=dicts;self.pages=pages;self.page=page
  self.patches=[];self.stack=[];self.line_offsets=[0];self.first_main_p=None;self.body_titles=None;self.missing=set()
  for m in re.finditer('\n',source):self.line_offsets.append(m.end())
 def pos(self):
  y,x=self.getpos();return self.line_offsets[y-1]+x
 def t(self,pt,en):
  if pt is None or en is None:return pt or en or ''
  if self.lang=='pt':return pt
  if self.lang=='en':return english(en)
  if pt==en:return en
  v=self.dicts[self.lang].get(en)
  if v is None:self.missing.add(en);return english(en)
  return v
 def handle_startendtag(self,tag,attrs):self.handle_starttag(tag,attrs,True)
 def handle_starttag(self,tag,attrs,selfclose=False):
  a=dict(attrs);orig=self.get_starttag_text();start=self.pos();end=start+len(orig);raw=orig
  blocked=any(x[2] for x in self.stack)
  if tag=='body':self.body_titles=(a.get('data-page-title-pt'),a.get('data-page-title-en'))
  if tag=='p' and any(x[0]=='main' for x in self.stack) and a.get('data-pt') and not self.first_main_p:self.first_main_p=(a['data-pt'],a.get('data-en',a['data-pt']))
  trans=(a.get('data-pt'),a.get('data-en'))
  do=not blocked and None not in trans and tag not in VOID and not selfclose
  if self.lang and not blocked:
   for name,prefix in [('aria-label','aria'),('alt','alt'),('title','title'),('placeholder','placeholder')]:
    if 'data-'+prefix+'-pt' in a and 'data-'+prefix+'-en' in a:
     raw=attr(raw,name,self.t(a['data-'+prefix+'-pt'],a['data-'+prefix+'-en']))
   # These shared controls are translated by the runtime as their state
   # changes, and must also have correct names in accessible static HTML.
   if tag=='nav' and a.get('id')=='main-nav':
    raw=attr(raw,'aria-label',self.t('Navegação principal','Main navigation'))
   if tag=='button' and 'menu' in a.get('class','').split():
    raw=attr(raw,'aria-label',self.t('Abrir menu','Open menu'))
  # Root templates retain their Portuguese markup and canonical URL, but expose
  # route metadata so the runtime can keep subsequent navigation in the active
  # language even when a visitor starts on an automatically detected root page.
  if not blocked and tag=='html':
   raw=attr(raw,'data-locale-page',self.page)
   if self.lang:
    raw=attr(raw,'lang',LANGS[self.lang][0]);raw=attr(raw,'data-site-locale',self.lang)
  if not blocked and tag=='a' and a.get('href'):
   href=a.get('data-local-route',a['href']);u=urlsplit(href)
   if not u.scheme and not u.netloc and (href.startswith('#') or u.path in self.pages):
    raw=attr(raw,'data-local-route',href)
    if self.lang:
     page=self.page if href.startswith('#') else u.path
     target=route(self.lang,page)+('?' + u.query if u.query else '')+('#'+u.fragment if u.fragment else '')
     raw=attr(raw,'href',target)
  if raw!=orig:self.patches.append((start,end,raw))
  if tag not in VOID and not selfclose:self.stack.append((tag,end,do,trans,blocked))
 def handle_endtag(self,tag):
  for i in range(len(self.stack)-1,-1,-1):
   if self.stack[i][0]==tag:
    x=self.stack[i];self.stack=self.stack[:i]
    if self.lang and x[2] and not x[4]:
     self.patches.append((x[1],self.pos(),esc(self.t(*x[3]))))
    return
 def output(self):
  result=self.source
  for a,b,r in sorted(self.patches,reverse=True):result=result[:a]+r+result[b:]
  return result

def clean(s,private):
 s=re.sub(r'<!-- LASCI SEO START -->.*?<!-- LASCI SEO END -->','',s,flags=re.S)
 s=re.sub(r'<!-- LASCI LANG FALLBACK START -->.*?<!-- LASCI LANG FALLBACK END -->','',s,flags=re.S)
 s=re.sub(r'<meta\b[^>]*(?:property|name)="(?:og:|twitter:)[^"]*"[^>]*>','',s,flags=re.I)
 s=re.sub(r'<link\b[^>]*rel="(?:canonical|alternate)"[^>]*>','',s,flags=re.I)
 s=re.sub(r'<meta\b[^>]*name="robots"[^>]*>','',s,flags=re.I)
 if private:
  s=s.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>',1)
 else:
  s=re.sub(r'(<body\b[^>]*>)\s*<div class="preview">.*?</div>',r'\1',s,count=1,flags=re.S)
 return s

def meta(source,lang,page,title,description,private,language_label):
 canonical=PUBLIC+route(lang,page)
 im,w,h=IMAGES.get(page,DEFAULT_IMAGE);image=PUBLIC+im
 locale=LANGS[lang or 'pt'][1]
 parts=['<!-- LASCI SEO START -->',f'<link rel="canonical" href="{esc(canonical)}">']
 for l,(code,_,_) in LANGS.items():
  parts.append(f'<link rel="alternate" hreflang="{code}" data-lang="{l}" href="{esc(PUBLIC+route(l,page))}">')
 parts.append(f'<link rel="alternate" hreflang="x-default" href="{esc(PUBLIC+route(None,page))}">')
 for key,val in [('og:type','website'),('og:site_name','LaSCI · UFCAT'),('og:title',title),('og:description',description),('og:url',canonical),('og:image',image),('og:image:width',w),('og:image:height',h),('og:image:alt','LaSCI · '+('Nereida' if page=='jogo-nereida.html' else 'UFCAT')),('og:locale',locale)]:
  parts.append(f'<meta property="{key}" content="{esc(val)}">')
 for l,(_,loc,_) in LANGS.items():
  if loc!=locale:parts.append(f'<meta property="og:locale:alternate" content="{loc}">')
 for key,val in [('twitter:card','summary_large_image'),('twitter:title',title),('twitter:description',description),('twitter:image',image),('twitter:image:alt','LaSCI · '+('Nereida' if page=='jogo-nereida.html' else 'UFCAT'))]:
  parts.append(f'<meta name="{key}" content="{esc(val)}">')
 # One conservative Organization node, no unsupported figures or claims.
 if page=='index.html':
  schema={'@context':'https://schema.org','@type':'ResearchOrganization','name':'Laboratório de Simulações Computacionais Inteligentes (LaSCI)','url':PUBLIC,'logo':PUBLIC+'images/website_logo.svg','parentOrganization':{'@type':'CollegeOrUniversity','name':'Universidade Federal de Catalão'},'address':{'@type':'PostalAddress','addressLocality':'Catalão','addressRegion':'Goiás','addressCountry':'BR'}}
  parts.append('<script type="application/ld+json">'+json.dumps(schema,ensure_ascii=False,separators=(',',':'))+'</script>')
 # Static pages remain navigable without JavaScript (including mobile).
 # The language links below the header replace the inactive legacy buttons.
 parts.append('<noscript><style>.topbar .header-actions{display:none!important}.topbar{height:auto!important;min-height:72px;flex-wrap:wrap;padding-block:12px;gap:12px}.topbar nav{display:flex!important;position:static!important;max-height:none;overflow:visible;flex:1 1 100%;flex-wrap:wrap;flex-direction:row;justify-content:flex-start;align-items:center;padding:0;border:0;box-shadow:none;gap:8px 16px}.topbar nav a{display:flex;align-items:center;min-height:44px;padding:8px 0;border-bottom:0;white-space:normal}</style></noscript>')
 parts.append('<!-- LASCI SEO END -->')
 source=re.sub(r'<title>.*?</title>',lambda _: '<title>'+esc(title)+'</title>',source,count=1,flags=re.S)
 source=re.sub(r'<meta\s+name="description"\s+content="[^"]*"\s*/?>',lambda _: '<meta name="description" content="'+esc(description)+'">',source,count=1)
 source=source.replace('</head>','\n'+'\n'.join(parts)+'\n</head>',1)
 # No-JS language navigation; language variants also listed in head + sitemap.
 links=' '.join(f'<a href="{esc(route(l,page) if lang else "./"+route(l,page))}" hreflang="{LANGS[l][0]}" lang="{LANGS[l][0]}">{esc(LANGS[l][2])}</a>' for l in LANGS)
 fallback='<!-- LASCI LANG FALLBACK START --><noscript><nav class="seo-language-links" aria-label="'+esc(language_label)+'">'+links+'</nav></noscript><!-- LASCI LANG FALLBACK END -->'
 source=source.replace('</header>','</header>'+fallback,1)
 return source

def generate(root,out,private):
 pages={p.name for p in root.glob('*.html') if p.name not in REDIRECTS and not re.fullmatch(r'google[0-9a-f]+\.html',p.name,re.I)}
 dicts={l:json.loads((root/'locales'/f'{l}.json').read_text()) for l in LANGS if l not in ('pt','en')}
 out.mkdir(parents=True,exist_ok=True);missing=[]
 for page in sorted(pages):
  source=clean((root/page).read_text(),private);probe=Translator(source,'pt',dicts,pages,page);probe.feed(source)
  default_title=html.unescape(re.search(r'<title>(.*?)</title>',source,re.S).group(1))
  if probe.body_titles and all(probe.body_titles):pt,en=probe.body_titles
  elif page=='index.html':pt,en='LaSCI | Física, simulação e inteligência','LaSCI | Physics, simulation and intelligence'
  elif page=='publicacoes.html':pt,en='LaSCI | Publicações','LaSCI | Publications'
  else:pt=en=default_title
  lead=probe.first_main_p or (default_title,default_title)
  root_desc=GAME_DESC['pt'] if page=='jogo-nereida.html' else trim(lead[0]);root_tr=Translator(source,None,dicts,pages,page);root_tr.feed(source);(out/page).write_text(meta(root_tr.output(),None,page,pt,root_desc,private,'Idioma'))
  for l in LANGS:
   tr=Translator(source,l,dicts,pages,page);tr.feed(source);result=tr.output();result=result.replace('<head>','<head><base href="../">',1)
   title=tr.t(pt,en);desc=GAME_DESC[l] if page=='jogo-nereida.html' else trim(tr.t(*lead))
   localized=meta(result,l,page,title,desc,private,tr.t('Idioma','Language'))
   if tr.missing:missing.append((page,l,sorted(tr.missing)))
   dest=out/l/page;dest.parent.mkdir(exist_ok=True);dest.write_text(localized)
 # Reciprocal hreflang sitemap for all public and x-default URLs.
 ns='http://www.sitemaps.org/schemas/sitemap/0.9';xn='http://www.w3.org/1999/xhtml';ET.register_namespace('',ns);ET.register_namespace('xhtml',xn)
 xml=ET.Element('{'+ns+'}urlset')
 for page in sorted(pages):
  variants=[(LANGS[l][0],PUBLIC+route(l,page)) for l in LANGS]+[('x-default',PUBLIC+route(None,page))]
  for _,loc in variants:
   u=ET.SubElement(xml,'{'+ns+'}url');ET.SubElement(u,'{'+ns+'}loc').text=loc
   for lang,href in variants:ET.SubElement(u,'{'+xn+'}link',{'rel':'alternate','hreflang':lang,'href':href})
 ET.ElementTree(xml).write(out/'sitemap.xml',encoding='utf-8',xml_declaration=True)
 print(f'{len(pages)} source pages; {len(pages)*7} localized pages; {len(pages)*8} sitemap URLs')
 if missing:
  for page,lang,keys in missing:print('Missing',page,lang,keys[:4])
  raise SystemExit('Missing translations: '+str(sum(len(x[2]) for x in missing)))

if __name__=='__main__':
 pa=argparse.ArgumentParser();pa.add_argument('root',type=Path);pa.add_argument('--output',type=Path);pa.add_argument('--private',action='store_true');a=pa.parse_args();generate(a.root,a.output or a.root,a.private)
