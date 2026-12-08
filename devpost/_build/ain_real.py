# Steps 1-3 of the Devpost explainer, built ONLY from real 390px screenshots taken on r/AmINormalDaily.
# The puppet narrates; the stage is a crop of the real screen plus one plain sentence.
import os, re
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'ain_steps.py')).read().split("def rail")[0])
HEAD=HEAD.replace('.pup{{','.pup{{').replace('width:170px;height:170px','width:130px;height:130px').replace('font-size:29px','font-size:27px')
def crop(src, srcw, y0, y1, w=330):
    s=w/srcw; h=int((y1-y0)*s)
    return f'<div style="flex:none;width:{w}px;height:{h}px;overflow:hidden;border:3px solid {INK};box-shadow:5px 5px 0 {INK}"><img src="{src}" style="display:block;width:{w}px;margin-top:-{int(y0*s)}px"></div>'
def page(step,pup,text,img,big,note):
    return HEAD+f'''<span class="tag">{step}</span><div class="top"><div class="pup"><img src="{pup}"></div><div class="bal">{text}</div></div>
<div style="display:flex;gap:24px;margin-top:20px;align-items:flex-start">{img}
<div><div style="font-size:30px;font-weight:800;line-height:1.05">{big}</div><div class="note" style="font-size:13px;line-height:1.45;opacity:.85;margin-top:14px">{note}</div></div></div></body></html>'''
P={
'step1':page('1 OF 4 · YOUR TAKE','puppet-smug.webp','Here’s a card. Tap or drag the <b>plain sock</b> to where <b>you</b> stand.',
  crop('real-step1.png',800,385,1335),'Your take. One tap on the rail places the plain sock.',
  'Real screen from r/AmINormalDaily at 390&nbsp;px, Dec 9: the warm-up card (from day No. 6, not counted). Plain sock tapped at 70.'),
'step2':page('2 OF 4 · YOUR GUESS','puppet-shrug.webp','Now the <b>striped sock</b>: where will <b>everyone else’s</b> middle land?',
  crop('real-step2.png',800,385,1335),'Your guess at the crowd’s middle. Then peg both.',
  'Same real screen a tap later: striped sock at 40. Nothing is scored yet.'),
'step3':page('3 OF 4 · THE REVEAL','puppet-gasp.webp','Peg both, and <b>every real take</b> hangs on the rail at once.',
  crop('real-step3.png',780,380,1560),'Points = 100 − the gap between your striped sock and the crowd middle. Card 5 counts double.',
  'Real screen from r/AmINormalDaily, Dec 8: a practice card on day No. 8. The crowd so far is one real take (30), so the dashed middle sits on it. Guess 45 → 15 away → +85. Every number on screen comes from real takes.'),
}
for k,v in P.items(): open(os.path.join(D,k+'.html'),'w').write(v)
