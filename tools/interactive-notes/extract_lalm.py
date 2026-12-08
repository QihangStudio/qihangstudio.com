"""Extract only presentation objects/media; never publish source documents or notes."""
from pathlib import Path
from pptx import Presentation
from lxml import etree
import json,hashlib
ROOT=Path(__file__).resolve().parents[2]
P=Presentation(ROOT/'private/interactive-notes/lake-of-art-loch-of-memory/LALM.pptx');out=ROOT/'frontend/notes/lake-of-art-loch-of-memory';media=out/'media';media.mkdir(exist_ok=True)
A='{http://schemas.openxmlformats.org/drawingml/2006/main}';PN='{http://schemas.openxmlformats.org/presentationml/2006/main}'
def color(el,path,fallback='transparent'):
 e=el.find(path)
 if e is None:return fallback
 for c in e.iter():
  if c.tag==A+'srgbClr':
   alpha=c.find(A+'alpha');v=c.get('val')
   if alpha is not None:return 'rgba('+','.join(str(int(v[i:i+2],16)) for i in [0,2,4])+','+str(int(alpha.get('val'))/100000)+')'
   return '#'+v
 return fallback
slides=[];strings=[]
for n,sl in enumerate(P.slides,1):
 r=sl._element;objects=[]
 for sh in sl.shapes:
  el=sh._element;sp=el.find(PN+'spPr');fill=color(el,'.//'+PN+'spPr/'+A+'solidFill');line=color(el,'.//'+PN+'spPr/'+A+'ln/'+A+'solidFill')
  geom=sp.find(A+'prstGeom') if sp is not None else None
  o={'id':str(sh.shape_id),'name':sh.name,'x':round(sh.left/9525,3),'y':round(sh.top/9525,3),'w':round(sh.width/9525,3),'h':round(sh.height/9525,3),'rotation':sh.rotation,'fill':fill,'line':line,'geometry':geom.get('prst') if geom is not None else 'rect'}
  if sh.shape_type==13:
   image=sh.image;name=hashlib.sha256(image.blob).hexdigest()[:16]+'.'+image.ext;(media/name).write_bytes(image.blob)
   o.update(image='media/'+name,crop=[sh.crop_left,sh.crop_top,sh.crop_right,sh.crop_bottom])
  elif sh.has_text_frame and sh.text:
   tf=sh.text_frame;o['inset']=[v/9525 for v in [tf.margin_left,tf.margin_top,tf.margin_right,tf.margin_bottom]];o['anchor']=str(tf.vertical_anchor);o['paragraphs']=[]
   for p in tf.paragraphs:
    runs=[]
    for run in p.runs:
     f=run.font;rpr=run._r.find(A+'rPr');runs.append({'text':run.text,'font':f.name or 'Aptos','size':f.size.pt*96/72 if f.size else 24,'bold':bool(f.bold),'italic':bool(f.italic),'spacing':float(rpr.get('spc','0'))/100*96/72 if rpr is not None else 0,'color':color(rpr,'.', '#25343c') if rpr is not None else '#25343c'})
    txt=''.join(x['text'] for x in runs)
    if txt and txt not in strings:strings.append(txt)
    end=p._p.find(A+'endParaRPr');blankSize=float(end.get('sz','1800'))/100*96/72 if end is not None else 24
    o['paragraphs'].append({'blankSize':blankSize,'text':txt,'align':str(p.alignment),'runs':runs})
  xfrm=sp.find(A+'xfrm') if sp is not None else None
  o['flipH']=xfrm is not None and xfrm.get('flipH')=='1';o['flipV']=xfrm is not None and xfrm.get('flipV')=='1'
  dash=sp.find(A+'ln/'+A+'prstDash') if sp is not None else None;o['dash']=dash.get('val') if dash is not None else 'solid'
  objects.append(o)
 effects=[];step=0
 for e in r.iter(PN+'cTn'):
  if e.get('presetClass') not in ['entr','exit']:continue
  node=e.get('nodeType');target=next(e.iter(PN+'spTgt'),None);animation=next(e.iter(PN+'animEffect'),None)
  if target is None:continue
  if node=='clickEffect':step+=1
  duration=next((int(t.get('dur')) for t in e.iter(PN+'cTn') if t.get('dur','').isdigit() and int(t.get('dur'))>1),500)
  effects.append({'target':target.get('spid'),'backgroundOnly':target.find(PN+'bg') is not None,'step':step,'automatic':node=='afterEffect','exit':e.get('presetClass')=='exit','duration':duration,'filter':animation.get('filter') if animation is not None else 'fade'})
 transition=next((e for e in r.iter() if e.tag.split('}')[-1]=='morph'),None)
 bg=color(r,'.//'+PN+'bg/'+PN+'bgPr/'+A+'solidFill','#f6f4ef')
 slides.append({'number':n,'background':bg,'objects':objects,'effects':effects,'steps':step,'transition':'morph' if transition is not None else 'fade'})
(out/'slides.json').write_text(json.dumps({'width':P.slide_width/9525,'height':P.slide_height/9525,'slides':slides},ensure_ascii=False))
Path('/private/tmp/lalm-strings.json').write_text(json.dumps(strings,ensure_ascii=False,indent=2))
print('\n'.join(f'{i}: {t}' for i,t in enumerate(strings)))
