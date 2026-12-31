"""Reproducible OOXML import. Publishes slide objects/used artwork, never source decks/video/notes.
Run with Python 3; no PowerPoint authoring library or network dependency.
"""
from pathlib import Path
import argparse, hashlib, json, posixpath, zipfile
import xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[2]
NS={'p':'http://schemas.openxmlformats.org/presentationml/2006/main','a':'http://schemas.openxmlformats.org/drawingml/2006/main','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
P='{'+NS['p']+'}';A='{'+NS['a']+'}';R='{'+NS['r']+'}'
def number(value,default=0):
 try:return float(value)
 except (ValueError,TypeError):return default
def px(value):return round(number(value)/9525,5)
def color(parent,path,fallback='transparent'):
 node=parent.find(path,NS) if parent is not None else None
 if node is None:return fallback
 rgb=next(node.iter(A+'srgbClr'),None)
 if rgb is None:return fallback
 value=rgb.get('val');alpha=rgb.find('a:alpha',NS)
 if alpha is not None:return 'rgba('+','.join(str(int(value[i:i+2],16)) for i in (0,2,4))+','+str(number(alpha.get('val'))/100000)+')'
 return '#'+value

def extract(source,output):
 archive=zipfile.ZipFile(source);slides=[];strings=[];media=output/'media';media.mkdir(parents=True,exist_ok=True)
 presentation=ET.fromstring(archive.read('ppt/presentation.xml'));size=presentation.find('p:sldSz',NS)
 slide_ids=presentation.find('p:sldIdLst',NS)
 rels={r.get('Id'):r.get('Target') for r in ET.fromstring(archive.read('ppt/_rels/presentation.xml.rels'))}
 for index,entry in enumerate(slide_ids,1):
  filename=posixpath.normpath(posixpath.join('ppt',rels[entry.get(R+'id')]))
  root=ET.fromstring(archive.read(filename));relfile=posixpath.join(posixpath.dirname(filename),'_rels',posixpath.basename(filename)+'.rels')
  relations={r.get('Id'):posixpath.normpath(posixpath.join(posixpath.dirname(filename),r.get('Target'))) for r in ET.fromstring(archive.read(relfile))}
  objects=[]
  for shape in root.find('p:cSld/p:spTree',NS):
   if shape.tag not in (P+'sp',P+'pic',P+'cxnSp'):continue
   info=shape.find('.//p:cNvPr',NS);sp=shape.find('p:spPr',NS);xfrm=sp.find('a:xfrm',NS) if sp is not None else None
   if info is None or xfrm is None:continue
   off=xfrm.find('a:off',NS);ext=xfrm.find('a:ext',NS);geom=sp.find('a:prstGeom',NS);line=sp.find('a:ln',NS);dash=sp.find('a:ln/a:prstDash',NS)
   obj={'id':info.get('id'),'name':info.get('name'),'x':px(off.get('x')),'y':px(off.get('y')),'w':px(ext.get('cx')),'h':px(ext.get('cy')),'rotation':number(xfrm.get('rot'))/60000,'flipH':xfrm.get('flipH')=='1','flipV':xfrm.get('flipV')=='1','fill':color(sp,'a:solidFill'),'line':color(sp,'a:ln/a:solidFill'),'lineWidth':px(line.get('w',12700)) if line is not None else 0,'dash':dash.get('val') if dash is not None else 'solid','geometry':geom.get('prst') if geom is not None else 'rect','opacity':1}
   if shape.tag==P+'pic':
    blip=shape.find('p:blipFill/a:blip',NS);target=relations[blip.get(R+'embed')];blob=archive.read(target);extension=Path(target).suffix.lower().replace('.jpeg','.jpg');name=hashlib.sha256(blob).hexdigest()[:16]+extension
    (media/name).write_bytes(blob);rect=shape.find('p:blipFill/a:srcRect',NS);alpha=blip.find('a:alphaModFix',NS)
    obj.update(image='media/'+name,crop=[number(rect.get(k))/100000 if rect is not None else 0 for k in ['l','t','r','b']],opacity=number(alpha.get('amt'),100000)/100000 if alpha is not None else 1)
   body=shape.find('p:txBody',NS)
   if body is not None and any(t.text for t in body.iter(A+'t')):
    prop=body.find('a:bodyPr',NS);obj['inset']=[px(prop.get(k,91440 if k in ['lIns','rIns'] else 45720)) for k in ['lIns','tIns','rIns','bIns']];obj['anchor']={'ctr':'MIDDLE','b':'BOTTOM'}.get(prop.get('anchor'),'TOP');obj['paragraphs']=[]
    for paragraph in body.findall('a:p',NS):
     pp=paragraph.find('a:pPr',NS);end=paragraph.find('a:endParaRPr',NS);runs=[]
     for run in paragraph:
      if run.tag not in [A+'r',A+'fld',A+'br']:continue
      if run.tag==A+'br':
       if runs:runs[-1]['text']+='\n'
       continue
      rp=run.find('a:rPr',NS);rp=rp if rp is not None else end
      latin=rp.find('a:latin',NS) if rp is not None else None
      runs.append({'text':run.findtext('a:t','',NS),'font':latin.get('typeface') if latin is not None else 'Aptos','size':number(rp.get('sz'),1800)/100*96/72 if rp is not None else 24,'bold':rp is not None and rp.get('b')=='1','italic':rp is not None and rp.get('i')=='1','spacing':number(rp.get('spc'))/100*96/72 if rp is not None else 0,'color':color(rp,'.','#25343C')})
     text=''.join(r['text'] for r in runs)
     if text=='ENGLISH 325':text='Personal Notes';runs[0]['text']=text
     if text and text not in strings:strings.append(text)
     ls=pp.find('a:lnSpc/a:spcPct',NS) if pp is not None else None
     obj['paragraphs'].append({'blankSize':number(end.get('sz'),1800)/100*96/72 if end is not None else 24,'text':text,'align':{'ctr':'CENTER','r':'RIGHT','just':'JUSTIFY'}.get(pp.get('algn') if pp is not None else '', 'LEFT'),'lineHeight':number(ls.get('val'))/100000 if ls is not None else 1.12,'runs':runs})
   objects.append(obj)
  effects=[];build=0;end=0;start=0
  for timing in root.iter(P+'cTn'):
   if timing.get('presetClass') not in ['entr','exit']:continue
   effect=timing.find('.//p:animEffect',NS);target=effect.find('.//p:spTgt',NS) if effect is not None else timing.find('.//p:spTgt',NS)
   if target is None:continue
   node=timing.get('nodeType');durationNode=effect.find('p:cBhvr/p:cTn',NS) if effect is not None else None;duration=number(durationNode.get('dur'),500) if durationNode is not None else 500
   cond=timing.find('p:stCondLst/p:cond',NS);delay=number(cond.get('delay')) if cond is not None else 0
   if node=='clickEffect':build+=1;start=delay;end=0
   elif node=='withEffect':start+=delay
   else:start=end+delay
   end=max(end,start+duration)
   paragraph=target.find('p:txEl/p:pRg',NS)
   effects.append({'target':target.get('spid'),'scope':'background' if target.find('p:bg',NS) is not None else 'paragraph' if paragraph is not None else 'object','paragraph':int(paragraph.get('st')) if paragraph is not None else None,'step':build,'automatic':node!='clickEffect','trigger':node,'start':start,'duration':duration,'exit':timing.get('presetClass')=='exit','filter':effect.get('filter') if effect is not None else 'fade'})
  transition=next((x for x in root.iter() if x.tag==P+'transition'),None);morph=any(x.tag.split('}')[-1]=='morph' for x in root.iter())
  duration=number(transition.get('{http://schemas.microsoft.com/office/powerpoint/2010/main}dur'),0) if transition is not None else 0
  if not duration:duration=1000 if morph else {'slow':2000,'med':1000,'fast':500}.get(transition.get('spd') if transition is not None else '',500)
  slides.append({'number':index,'background':color(root,'p:cSld/p:bg/p:bgPr/a:solidFill','#F6F4EF'),'objects':objects,'effects':effects,'steps':build,'transition':'morph' if morph else 'fade','transitionDuration':duration,'recordedAdvance':number(transition.get('advTm')) if transition is not None else 0})
  # Web playback policy: automatically start the lake-photo reveal on entry.
  # Retain the original click-group metadata and its four sequential fades.
  if index==10:slides[-1]['autoplayBuilds']=[1]
 deck={'version':2,'width':px(size.get('cx')),'height':px(size.get('cy')),'slides':slides}
 (output/'slides.json').write_text(json.dumps(deck,ensure_ascii=False,separators=(',',':')))
 return deck,strings
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--source',type=Path,default=ROOT/'private/interactive-notes/lalm-refinement-2026-12-08/LALM.pptx');parser.add_argument('--output',type=Path,default=ROOT/'frontend/notes/lake-of-art-loch-of-memory');args=parser.parse_args();deck,strings=extract(args.source,args.output)
 print(json.dumps({'slides':len(deck['slides']),'size':[deck['width'],deck['height']],'objects':sum(len(s['objects']) for s in deck['slides']),'effects':sum(len(s['effects']) for s in deck['slides'])}))
