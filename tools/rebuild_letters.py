from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
import json
import sys
root=Path(__file__).resolve().parents[1]
font=TTFont(sys.argv[1] if len(sys.argv)>1 else '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',fontNumber=0)
mapping=font.getBestCmap()
g=font.getGlyphSet()
class Pen(BasePen):
 def point(self,p):return [int(round(a)) for a in p]
 def _moveTo(self,p):self.out.append([0,*self.point(p)])
 def _lineTo(self,p):self.out.append([1,*self.point(p)])
 def _curveToOne(self,a,b,c):self.out.append([2,*self.point(a),*self.point(b),*self.point(c)])
 def _closePath(self):self.out.append([3])
data={}
scripts=''.join((root/file).read_text(encoding='utf8') for file in ('town.js','riverside.js'))
chars=set(''.join(c for c in scripts if ord(c)>127)+''.join(chr(i) for i in range(32,127)))
for c in sorted(chars):
 if ord(c) not in mapping:continue
 k=g[mapping[ord(c)]]
 p=Pen(g);p.out=[];k.draw(p)
 data[c]=[k.width,p.out]
(root/'letters.js').write_text('const contours='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
