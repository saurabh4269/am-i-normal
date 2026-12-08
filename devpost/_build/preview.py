# Devpost look-alike: plain Markdown -> plain HTML, default sans-serif, no custom styling inside the story.
import re,sys,html,os
md_path,title,tagline,built,out=sys.argv[1:6]
def inline(t):
    t=html.escape(t,quote=False)
    t=re.sub(r'!\[([^\]]*)\]\(([^)]+)\)',r'<img alt="\1" src="\2">',t)
    t=re.sub(r'\[([^\]]+)\]\(([^)]+)\)',r'<a href="\2">\1</a>',t)
    t=re.sub(r'`([^`]+)`',r'<code>\1</code>',t)
    t=re.sub(r'\*\*([^*]+)\*\*',r'<strong>\1</strong>',t)
    t=re.sub(r'\*([^*]+)\*',r'<em>\1</em>',t)
    return t
lines=open(md_path).read().split('\n'); o=[]; lst=None; para=[]
def flush():
    global para,lst
    if para: o.append('<p>'+inline(' '.join(para))+'</p>'); para=[]
    if lst: o.append(f'</{lst}>'); lst=None
for l in lines:
    if not l.strip(): flush(); continue
    m=re.match(r'^(#{1,3}) (.*)',l)
    if m: flush(); o.append(f'<h{len(m.group(1))}>{inline(m.group(2))}</h{len(m.group(1))}>'); continue
    m=re.match(r'^(\d+\.|-) (.*)',l)
    if m:
        if para: o.append('<p>'+inline(' '.join(para))+'</p>'); para=[]
        k='ol' if m.group(1)[0].isdigit() else 'ul'
        if lst!=k:
            if lst: o.append(f'</{lst}>')
            o.append(f'<{k}>'); lst=k
        o.append('<li>'+inline(m.group(2))+'</li>'); continue
    if l.startswith('!['): flush(); o.append('<p>'+inline(l)+'</p>'); continue
    para.append(l.strip())
flush()
tags=''.join(f'<li>{html.escape(b.strip())}</li>' for b in built.split(','))
page=f'''<!doctype html><html><head><meta charset="utf-8"><style>
/* Approximation of a Devpost software page. The story column gets NO custom fonts: plain sans-serif, as Devpost renders Markdown. */
*{{box-sizing:border-box}} body{{margin:0;background:#fff;color:#333;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6}}
.nav{{height:54px;border-bottom:1px solid #e5e5e5;display:flex;align-items:center;padding:0 40px;gap:28px;font-size:14px;color:#333}}
.logo{{background:#003E54;color:#fff;font-weight:800;letter-spacing:2px;padding:4px 14px;font-size:20px;clip-path:polygon(6% 0,94% 0,100% 50%,94% 100%,6% 100%,0 50%)}}
.hero{{background:#003E54;color:#fff;text-align:center;padding:40px 60px 44px}}
.hero h1{{margin:0;font-size:32px;line-height:1.2}} .hero p{{margin:12px auto 0;font-size:19px;max-width:900px;line-height:1.45}}
.btns{{margin-top:22px;display:flex;gap:16px;justify-content:center}}.btns span{{padding:9px 18px;font-weight:700;font-size:14px;background:#2BA8A0}}.btns span+span{{background:#2D7FD3}}
.tabs{{border-bottom:1px solid #e5e5e5;padding:0 48px;display:flex;gap:50px;font-weight:700;letter-spacing:1.5px;font-size:17px;color:#aab}}
.tabs span{{padding:16px 6px 14px}}.tabs span:first-child{{color:#003E54;border-bottom:3px solid #2D7FD3}}
.wrap{{display:flex;gap:56px;max-width:1100px;margin:0 auto;padding:30px 30px 80px}}
.story{{width:700px;flex:none}}
.video{{width:700px;height:394px;background:#222;color:#bbb;display:flex;align-items:center;justify-content:center;font-size:14px;margin-bottom:14px;text-align:center}}
.story h2{{font-size:26px;font-weight:600;color:#222;margin:34px 0 12px}} .story h3{{font-size:20px}}
.story img{{max-width:100%;display:block}} .story p{{margin:0 0 16px}}
.story code{{font-family:monospace;background:#f3f3f3;padding:0 3px}}
.side{{width:290px;font-size:15px}} .side h4{{letter-spacing:1.5px;font-size:17px;color:#333;margin:0 0 10px;font-weight:600}}
.side ul{{list-style:none;padding:0;margin:0 0 30px;display:flex;flex-wrap:wrap;gap:6px}} .side li{{background:#f1f1f1;padding:2px 10px;font-size:13px}}
.side a{{color:#2D7FD3;display:block;margin-bottom:6px;word-break:break-all}}
.flag{{position:absolute;right:16px;top:10px;font-size:11px;color:#999;font-family:monospace}}
</style></head><body><div class="flag">try-out mock of a Devpost page · not the real site</div>
<div class="nav"><span class="logo">DEVPOST</span><span>Join a hackathon ▾</span><span>Host a hackathon ▾</span><span>Resources ▾</span></div>
<div class="hero"><h1>{html.escape(title)}</h1><p>{html.escape(tagline)}</p><div class="btns"><span>♥ Like</span><span>❝ Comment</span></div></div>
<div class="tabs"><span>STORY</span><span>UPDATES</span></div>
<div class="wrap"><div class="story"><div class="video">[ Video field: YouTube / Vimeo embed + image-gallery carousel go here ]</div>
{''.join(o)}</div>
<div class="side"><h4>SUBMITTED TO</h4><p>Reddit's Game of the Day Hackathon</p><h4>BUILT WITH</h4><ul>{tags}</ul><h4>TRY IT OUT</h4><a>developers.reddit.com/apps/…</a><a>reddit.com/r/…</a></div></div></body></html>'''
open(out,'w').write(page)
