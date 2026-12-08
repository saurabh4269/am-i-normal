# Am I Normal? explainer steps, Evolution-of-Trust style: one idea per frame, puppet narrator in a balloon.
import os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'src')
INK='#201A20';LEM='#FFE548';ORA='#FF874D';LAV='#B7A6F2'
HEAD=f'''<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Patrick+Hand&family=Space+Mono:wght@700&display=swap" rel="stylesheet">
<style>*{{box-sizing:border-box;margin:0}}
body{{width:700px;background:{LEM};color:{INK};font-family:'Bricolage Grotesque';padding:20px 22px 22px;position:relative}}
.tag{{display:inline-block;font-family:'Space Mono';font-size:13px;background:{INK};color:{LEM};padding:4px 10px;letter-spacing:1px}}
.top{{display:flex;gap:22px;align-items:center;margin-top:12px}}
.pup{{flex:none;width:170px;height:170px;border:3px solid {INK};box-shadow:5px 5px 0 {INK};overflow:hidden;background:#fff}}
.pup img{{width:100%;height:100%;object-fit:cover}}
.bal{{position:relative;background:#fff;border:3px solid {INK};border-radius:22px;padding:16px 22px;font-family:'Patrick Hand';font-size:29px;line-height:1.12;box-shadow:4px 4px 0 {INK}}}
.bal:before{{content:"";position:absolute;left:-22px;top:46%;border:11px solid transparent;border-right:12px solid {INK}}}
.bal:after{{content:"";position:absolute;left:-14px;top:calc(46% + 3px);border:8px solid transparent;border-right:9px solid #fff}}
.nt:before,.nt:after{{display:none}}
.bal b{{color:#D9541E}}
.stage{{margin-top:20px;background:#FFFBEA;border:3px solid {INK};padding:16px 22px 14px;box-shadow:5px 5px 0 {INK}}}
.q{{font-size:21px;font-weight:800;margin-bottom:6px}}
.lab{{font-family:'Space Mono';font-size:12px;display:flex;justify-content:space-between;margin-top:4px}}
.note{{font-family:'Space Mono';font-size:11px;margin-top:10px;opacity:.75}}
.row{{font-family:'Space Mono';font-size:12px;margin:6px 0 -6px}}
</style></head><body>'''
def rail(socks,h=78,middle=None,gap=None):
    # socks: list of (x 0..1, kind) ; kind plain/striped/crowd
    W=610
    s=f'<svg width="{W}" height="{h}" viewBox="0 0 {W} {h}" style="display:block;overflow:visible">'
    s+=f'<path d="M6 16 Q{W/2} 26 {W-6} 16" stroke="{INK}" stroke-width="3" fill="none"/>'
    for i in range(11): s+=f'<line x1="{6+i*(W-12)/10}" y1="{14 if i%5 else 10}" x2="{6+i*(W-12)/10}" y2="{24 if i%5 else 28}" stroke="{INK}" stroke-width="2"/>'
    if middle is not None:
        mx=6+middle*(W-12); s+=f'<line x1="{mx}" y1="0" x2="{mx}" y2="{h}" stroke="{INK}" stroke-width="2.5" stroke-dasharray="6 5"/><text x="{mx+6}" y="{h-2}" font-family="Space Mono" font-size="12" font-weight="700">crowd middle</text>'
    for x,k in socks:
        cx=6+x*(W-12)
        if k=='crowd':
            s+=f'<g transform="translate({cx-16},18) scale(.62)" opacity=".9"><path fill="{LAV}" stroke="{INK}" stroke-width="3" stroke-linejoin="round" d="M22 4 H42 V36 Q42 42 37 45 L20 57 C14 62 7 60 4 55 C1 50 3 45 8 42 L19 34 Q22 32 22 28 Z"/></g>'
        elif k=='plain':
            s+=f'<g transform="translate({cx-32},12)"><path fill="{ORA}" stroke="{INK}" stroke-width="3" stroke-linejoin="round" d="M22 4 H42 V36 Q42 42 37 45 L20 57 C14 62 7 60 4 55 C1 50 3 45 8 42 L19 34 Q22 32 22 28 Z"/></g>'
        else:
            s+=f'''<g transform="translate({cx-32},12)"><path fill="#fff" stroke="{INK}" stroke-width="3" stroke-linejoin="round" d="M22 4 H42 V36 Q42 42 37 45 L20 57 C14 62 7 60 4 55 C1 50 3 45 8 42 L19 34 Q22 32 22 28 Z"/>
            <path d="M22 10 H42 M22 17 H42 M22 24 H42" stroke="{LAV}" stroke-width="4"/><path fill="none" stroke="{INK}" stroke-width="3" stroke-linejoin="round" d="M22 4 H42 V36 Q42 42 37 45 L20 57 C14 62 7 60 4 55 C1 50 3 45 8 42 L19 34 Q22 32 22 28 Z"/></g>'''
    if gap:
        a,b=[6+v*(W-12) for v in gap]
        s+=f'<path d="M{a} {h-26} H{b}" stroke="{ORA}" stroke-width="4"/><path d="M{a} {h-34} v16 M{b} {h-34} v16" stroke="{ORA}" stroke-width="4"/><text x="{(a+b)/2}" y="{h-34}" text-anchor="middle" font-family="Space Mono" font-weight="700" font-size="13" fill="#D9541E">gap</text>'
    return s+'</svg>'
ENDS='<div class="lab"><span>Nobody does it</span><span>Everyone does it</span></div>'
Q='<div class="q">Leaving a pan to “soak” for three days</div>'
S3=os.environ.get('S3','reveal.png');S3W,S3X,S3Y,S3H=[int(v) for v in os.environ.get('S3CROP','600 0 0 400').split()]
def page(step,pup,text,stage): return HEAD+f'<span class="tag">{step}</span><div class="top"><div class="pup"><img src="{pup}"></div><div class="bal">{text}</div></div><div class="stage">{stage}</div></body></html>'
pages={
'step1':page('1 OF 4 · YOUR TAKE','puppet-smug.webp','Here’s today’s card. Drag the <b>plain sock</b> to where <b>you</b> stand.',
   Q+'<div class="row">YOUR TAKE</div>'+rail([(0.28,'plain')])+ENDS),
'step2':page('2 OF 4 · YOUR GUESS','puppet-shrug.webp','Now the <b>striped sock</b>: where will <b>everyone else’s</b> middle land?',
   Q+'<div class="row">YOUR TAKE</div>'+rail([(0.28,'plain')],h=70)+'<div class="row" style="margin-top:4px">YOUR GUESS AT THE CROWD’S MIDDLE</div>'+rail([(0.62,'striped')])+ENDS),
# step 3 is a real screenshot from r/AmINormalDaily (crop of the rail card), not a drawing.
'step3':page('3 OF 4 · THE REVEAL','puppet-gasp.webp','Peg both, and <b>every real take</b> hangs on the rail at once.',
   f'<div style="height:{S3H}px;overflow:hidden;border:3px solid {INK}"><img src="{S3}" style="display:block;width:{S3W}px;margin:-{S3Y}px 0 0 -{S3X}px"></div>'+
   '<div style="font-size:22px;font-weight:800;margin-top:12px">Your points = 100 − the gap between your striped sock and the crowd middle. Card 5 counts double.</div><div class="note" style="font-size:13px">Real screen from r/AmINormalDaily, Dec 8: a practice card. The “crowd” so far is one real take (30), so the dashed middle sits on it. Your guess 45 → 15 away → +85.</div>'),
}
for k,v in pages.items(): open(os.path.join(D,k+'.html'),'w').write(v)
cards=''.join(f'<img src="card-{c}.png" style="width:150px;border:3px solid {INK};box-shadow:4px 4px 0 {INK};transform:rotate({r}deg);margin:0 -6px">' for c,r in (('telepath',-6),('certified-weird',-2),('secret-normie',2),('fence-sitter',6)))
open(os.path.join(D,'step4.html'),'w').write(HEAD+f'''<span class="tag">4 OF 4 · YOUR CARD</span><div class="top"><div class="bal nt" style="margin-left:0">Read the room, or don’t. Either way you get <b>one card a day</b> for your drawer.</div></div>
<div style="display:flex;justify-content:center;margin:26px 0 8px">{cards}</div>
</body></html>''')
