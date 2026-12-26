from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
import re
root=Path(__file__).parent/'dist'
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.links=[];self.h1=0;self.title=0;self.desc=0
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='h1':self.h1+=1
  if tag=='title':self.title+=1
  if tag=='meta' and a.get('name')=='description':self.desc+=1
  if tag in ('a','img','script','link'):
   link=a.get('href',a.get('src',''))
   if link.startswith('/') and not link.startswith('//'):self.links.append(link)
pages=list(root.rglob('index.html'));assert len(pages)==10
for p in pages:
 text=p.read_text();a=Parser();a.feed(text)
 assert a.h1==1 and a.title==1 and a.desc==1,p
 assert 'noindex,nofollow' in text,p
 for u in a.links:
  path=urlsplit(u).path
  dest=root/path.lstrip('/')
  if dest.is_dir():dest=dest/'index.html'
  assert dest.exists(),(p,u)
assert 'Disallow: /' in (root/'robots.txt').read_text()
print(f'PASS: {len(pages)} HTML pages, internal paths, unique H1s, metadata, noindex preview protection.')

# Window cleaning is available for a direct inquiry, not an online estimate.
for relative in ('index.html','estimate/index.html'):
 text=(root/relative).read_text()
 assert 'Window cleaning' not in text and 'value="windows"' not in text
 assert 'data-builder-item="deck"' in text
assert '<option>Window cleaning</option>' in (root/'contact-us/index.html').read_text()
print('PASS: window cleaning removed from both estimate interfaces, direct inquiry retained.')
