"""Build a proportional pixel display face, portable text fonts and interface sprites."""
from pathlib import Path
from collections import defaultdict
import shutil
from PIL import Image, ImageDraw
from fontTools import subset
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

OUT=Path(__file__).resolve().parents[1]/"assets"
FONTS=OUT/"fonts"
# Five-bit rows, from cap height to baseline, followed by descenders as needed.
ROWS={
"A":"0e 11 11 1f 11 11 11","B":"1e 11 11 1e 11 11 1e","C":"0f 10 10 10 10 10 0f",
"D":"1e 11 11 11 11 11 1e","E":"1f 10 10 1e 10 10 1f","F":"1f 10 10 1e 10 10 10",
"G":"0f 10 10 17 11 11 0f","H":"11 11 11 1f 11 11 11","I":"07 02 02 02 02 02 07",
"J":"07 02 02 02 02 12 0c","K":"11 12 14 18 14 12 11","L":"10 10 10 10 10 10 1f",
"M":"11 1b 15 15 11 11 11","N":"11 19 19 15 13 13 11","O":"0e 11 11 11 11 11 0e",
"P":"1e 11 11 1e 10 10 10","Q":"0e 11 11 11 15 12 0d","R":"1e 11 11 1e 14 12 11",
"S":"0f 10 10 0e 01 01 1e","T":"1f 04 04 04 04 04 04","U":"11 11 11 11 11 11 0e",
"V":"11 11 11 11 11 0a 04","W":"11 11 11 15 15 1b 11","X":"11 11 0a 04 0a 11 11",
"Y":"11 11 0a 04 04 04 04","Z":"1f 01 02 04 08 10 1f",
"a":"00 00 0e 01 0f 11 0f","b":"10 10 1e 11 11 11 1e","c":"00 00 0f 10 10 10 0f",
"d":"01 01 0f 11 11 11 0f","e":"00 00 0e 11 1f 10 0f","f":"03 04 0f 04 04 04 04",
"g":"00 00 0f 11 11 11 0f 01 0e","h":"10 10 1e 11 11 11 11","i":"01 00 01 01 01 01 01",
"j":"01 00 03 01 01 01 01 01 06","k":"10 10 12 14 18 14 12","l":"03 01 01 01 01 01 01",
"m":"00 00 1a 15 15 15 15","n":"00 00 1e 11 11 11 11","o":"00 00 0e 11 11 11 0e",
"p":"00 00 1e 11 11 11 1e 10 10","q":"00 00 0f 11 11 11 0f 01 01","r":"00 00 0b 0c 08 08 08",
"s":"00 00 0f 10 0e 01 1e","t":"04 04 0f 04 04 04 03","u":"00 00 11 11 11 11 0f",
"v":"00 00 11 11 11 0a 04","w":"00 00 11 11 15 15 0a","x":"00 00 11 0a 04 0a 11",
"y":"00 00 11 11 11 11 0f 01 0e","z":"00 00 1f 02 04 08 1f",
"0":"0e 11 13 15 19 11 0e","1":"02 06 02 02 02 02 07","2":"0e 11 01 02 04 08 1f",
"3":"1e 01 01 0e 01 01 1e","4":"02 06 0a 12 1f 02 02","5":"1f 10 10 1e 01 01 1e",
"6":"0e 10 10 1e 11 11 0e","7":"1f 01 02 04 08 08 08","8":"0e 11 11 0e 11 11 0e",
"9":"0e 11 11 0f 01 01 0e","'":"01 01 00 00 00 00 00","’":"01 01 02 00 00 00 00",
".":"00 00 00 00 00 00 01","-":"00 00 00 07 00 00 00","!":"01 01 01 01 01 00 01",
"&":"0c 12 14 08 15 12 0d",":":"00 00 01 00 00 01 00","/":"01 02 02 04 08 08 10",
}


def bitmap_font():
    glyphs={}; metrics={}; cmap={}
    order=[".notdef","space"]
    for name in order:
        glyphs[name]=TTGlyphPen(None).glyph();metrics[name]=(310,0)
    cmap[32]="space"
    for ch,rows in ROWS.items():
        name="uni%04X"%ord(ch)
        cells={(x,6-j) for j,val in enumerate(rows.split()) for x in range(5) if int(val,16)&(1<<(4-x))}
        left=min(x for x,y in cells)
        cells={(x-left,y) for x,y in cells}
        pen=TTGlyphPen(None)
        # Merge the boundaries of adjoining cells into solid polygon contours.
        edges=defaultdict(set)
        for x,y in cells:
            for a,b,neighbor in [((x,y),(x,y+1),(x-1,y)),((x,y+1),(x+1,y+1),(x,y+1)),
                                  ((x+1,y+1),(x+1,y),(x+1,y)),((x+1,y),(x,y),(x,y-1))]:
                if neighbor not in cells: edges[a].add(b)
        while edges:
            start=current=min(edges)
            pen.moveTo((start[0]*100,start[1]*100))
            while True:
                nxt=min(edges[current]); edges[current].remove(nxt)
                if not edges[current]: del edges[current]
                if nxt==start: break
                pen.lineTo((nxt[0]*100,nxt[1]*100));current=nxt
            pen.closePath()
        glyphs[name]=pen.glyph()
        metrics[name]=((max(x for x,y in cells)+1)*100+85,0)
        order.append(name);cmap[ord(ch)]=name
    fb=FontBuilder(800,isTTF=True)
    fb.setupGlyphOrder(order);fb.setupCharacterMap(cmap);fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics);fb.setupHorizontalHeader(ascent=725,descent=-210)
    fb.setupNameTable({"familyName":"Camp Display","styleName":"Regular","uniqueFontIdentifier":"CampDisplay1",
                       "fullName":"Camp Display","psName":"CampDisplay-Regular","version":"Version 1.0"})
    fb.setupOS2(sTypoAscender=725,sTypoDescender=-210,usWinAscent=725,usWinDescent=210,sTypoLineGap=0)
    fb.setupPost();fb.font.flavor="woff";fb.save(FONTS/"camp-display.woff")


def text_fonts():
    for folder,name,out in [("dm-mono","DMMono_400Regular","dm-mono"),
                             ("dm-sans","DMSans_400Regular","dm-sans"),
                             ("dm-sans","DMSans_700Bold","dm-sans-bold")]:
        base=Path(__file__).resolve().parent/"font-sources"/folder
        opts=subset.Options();opts.flavor="woff"
        face=subset.load_font(str(base/(name+".ttf")),opts)
        sub=subset.Subsetter(options=opts);sub.populate(unicodes=list(range(32,383))+list(range(0x2000,0x2040))+[0xd7,0x2212])
        sub.subset(face);face.flavor="woff";face.save(FONTS/(out+".woff"))
        shutil.copyfile(base/"OFL.txt",FONTS/(folder+"-license.txt"))


def icons():
    specs={
      "tent": [[(1,13),(7,4),(13,13),(1,13)],[(5,3),(8,6),(10,3)],[(5,13),(7,9),(9,13)],[(12,8),(15,13)]],
      "scroll": [[(2,2),(12,2),(12,10)],[(3,2),(3,12),(5,14),(12,14),(14,12),(14,10),(7,10),(7,12),(5,14)],[(5,5),(9,5)],[(5,7),(8,7)]],
      "character": [[(5,2),(10,2),(12,4),(12,8),(10,10),(5,10),(3,8),(3,4),(5,2)],[(4,6),(11,6)],[(2,14),(3,12),(6,11)],[(10,11),(13,12),(14,14)]],
      "mail": [[(1,3),(14,3),(14,12),(1,12),(1,3)],[(1,4),(7,9),(8,9),(14,4)]],
      "pin": [[(5,1),(10,1),(13,4),(13,8),(8,14),(7,14),(2,8),(2,4),(5,1)],[(6,5),(9,5),(9,7),(6,7),(6,5)]],
      "download": [[(7,1),(7,10)],[(4,7),(7,10),(10,7)],[(2,10),(2,13),(13,13),(13,10)]],
      "wind": [[(1,5),(9,5),(11,3),(10,1),(8,1)],[(2,8),(13,8),(15,6),(14,4)],[(1,11),(9,11),(11,13),(10,15),(8,15)]],
      "mute": [[(1,6),(4,6),(7,3),(7,12),(4,9),(1,9),(1,6)],[(10,6),(14,10)],[(14,6),(10,10)]],
      "sound": [[(1,6),(4,6),(7,3),(7,12),(4,9),(1,9),(1,6)],[(10,5),(12,7),(12,9),(10,11)],[(12,2),(15,5),(15,11),(12,14)]],
      "book": [[(1,3),(6,3),(8,5),(10,3),(15,3),(15,12),(10,12),(8,14),(6,12),(1,12),(1,3)],[(8,5),(8,14)]],
      "compass": [[(7,1),(9,5),(14,7),(10,9),(8,14),(6,10),(1,8),(5,6),(7,1)]],
      "menu": [[(2,4),(14,4)],[(2,8),(14,8)],[(2,12),(14,12)]],
      "close": [[(3,3),(12,12)],[(12,3),(3,12)]],
      "copy": [[(5,5),(13,5),(13,14),(5,14),(5,5)],[(3,11),(2,11),(2,2),(10,2),(10,3)]],
      "pause": [[(5,3),(5,12)],[(10,3),(10,12)]],
      "play": [[(4,3),(12,8),(4,13),(4,3)]],
      "plus": [[(3,8),(13,8)],[(8,3),(8,13)]],
      "link": [[(7,5),(9,3),(12,3),(14,5),(14,7),(11,10)],[(8,11),(6,13),(3,13),(1,11),(1,9),(4,6)],[(5,10),(10,5)]],
      "crystal": [[(7,1),(14,7),(7,15),(1,7),(7,1)],[(1,7),(14,7)],[(7,1),(5,7),(7,15)]],
    }
    target=OUT/"icons";target.mkdir(exist_ok=True)
    for key,paths in specs.items():
        im=Image.new("RGBA",(16,16));d=ImageDraw.Draw(im)
        for path in paths: d.line(path,fill="white",width=2 if key in ["menu","pause"] else 1)
        im.save(target/(key+".png"))
    im=Image.new("RGBA",(20,22));d=ImageDraw.Draw(im)
    rows=["          r         ","         rr         ","         rr         ","     r  ror         ","     rrrror   r     ",
          "     roooorr rr     ","   r roryyrror      ","   rrooryyyorr      ","   rrooyyyyorr r    ","    royywwyyoor     ",
          "   rroyywwyyyor     ","    royywwwyyor     ","     oyywyyyyo      ","      oyyyyo        ","       yooo         ",
          "   bb         bb    ","  bbbbbb  bbbbbbb   ","     bbbbbbbb       ","   bbbbhhbbbbbbb    ","  bbhhh     hhbb    "]
    cols={"r":"#b95a39","o":"#f28a46","y":"#ffc665","w":"#fff0b1","b":"#846044","h":"#c79765"}
    for j,row in enumerate(rows):
        for i,k in enumerate(row):
            if k in cols:d.point((i,j),fill=cols[k])
    im.save(OUT/"firemark.png")
    im.resize((64,64),Image.Resampling.NEAREST).save(OUT/"favicon.png")


if __name__=="__main__":
    FONTS.mkdir(parents=True,exist_ok=True)
    bitmap_font();text_fonts();icons()
