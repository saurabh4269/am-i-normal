import os
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','public')
INK='#201A20';LEM='#FBE53E';ORA='#FF874D';LAV='#C7A9FA'
SOCK='M22 4 H42 V36 Q42 42 37 45 L20 57 C14 62 7 60 4 55 C1 50 3 45 8 42 L19 34 Q22 32 22 28 Z'
def sock(x,y,kind,s=1.0,rot=0):
    fill={'plain':ORA,'crowd':LAV,'striped':'#fff','card':'#FFFAE9'}[kind]
    g=f'<g transform="translate({x},{y}) rotate({rot}) scale({s}) translate(-32,0)"><path fill="{fill}" stroke="{INK}" stroke-width="3.5" stroke-linejoin="round" d="{SOCK}"/>'
    if kind=='striped': g+=f'<path d="M23 11 H41 M23 18 H41 M23 25 H41" stroke="{LAV}" stroke-width="4"/><path fill="none" stroke="{INK}" stroke-width="3.5" stroke-linejoin="round" d="{SOCK}"/>'
    g+=f'<rect x="28" y="-6" width="8" height="16" rx="2" fill="#C98A4B" stroke="{INK}" stroke-width="2.5"/></g>'
    return g
FONT=f'''@font-face{{font-family:SM;src:url(file://{A}/fonts/space-mono-latin-700.woff2)}}'''
head=f'<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&display=swap" rel="stylesheet"><style>{FONT}*{{margin:0}}body{{background:{LEM}}}</style></head><body>'
# ICON 512
icon=head+f'''<div style="width:512px;height:512px;background:{LEM};position:relative;overflow:hidden">
<img src="file://{A}/art/puppet-smug.webp" style="position:absolute;width:700px;left:-120px;top:20px"></div></body></html>'''
open('icon.html','w').write(icon)
# BANNER 1920x384
W,H=1920,384; ry=120
rail=f'<path d="M0 {ry} H290 M1530 {ry} H{W}" stroke="{INK}" stroke-width="5"/>'+''.join(f'<line x1="{x}" y1="{ry-12}" x2="{x}" y2="{ry+12}" stroke="{INK}" stroke-width="4"/>' for x in list(range(40,290,96))+list(range(1570,W,96)))
socks=''
import random; random.seed(7)
xs=[60,150,1700,1790,1880]
for i,x in enumerate(xs): socks+=sock(x,ry+4,'crowd',1.5,random.choice([-5,-2,3,6]))
socks+=sock(240,ry+4,'plain',1.7,-4)+sock(1610,ry+4,'striped',1.7,5)
svg=f'<svg width="{W}" height="{H}" style="position:absolute;left:0;top:0;z-index:2">{rail}{socks}</svg>'
banner=head+f'''<div style="width:{W}px;height:{H}px;position:relative;overflow:hidden;background:{LEM}">
{svg}
<img src="file://{A}/art/puppet-inspect.webp" style="position:absolute;height:360px;left:110px;bottom:-20px">
<div style="position:absolute;left:965px;top:110px;transform:translateX(-50%);text-align:center;font-family:'Bricolage Grotesque';color:{INK}">
<div style="font-size:84px;font-weight:800;line-height:1;letter-spacing:-2px">Am I Normal?</div>
<div style="font-family:SM;font-size:28px;margin-top:14px;background:{INK};color:{LEM};padding:6px 16px;display:inline-block">5 NEW CARDS DAILY · 00:00 UTC</div></div>
<img src="file://{A}/art/puppet-smug.webp" style="position:absolute;height:330px;left:1250px;bottom:-20px">
</div></body></html>'''
open('banner.html','w').write(banner)
