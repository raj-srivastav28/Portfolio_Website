"""Render the portfolio's original bitmap and ASCII artwork. Requires Pillow."""
from math import cos, sin, pi, exp
from pathlib import Path
import random
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "assets"
W, H = 900, 340


def rgb(colour):
    if isinstance(colour, tuple):
        return colour
    return tuple(bytes.fromhex(colour.lstrip("#")))


def mix(a, b, t):
    return tuple(round(x + (y - x) * max(0, min(1, t))) for x, y in zip(rgb(a), rgb(b)))


def line_y(points, x):
    for (a, y), (b, z) in zip(points, points[1:]):
        if x <= b:
            return y + (z - y) * (x - a) / max(1, b - a)
    return points[-1][1]


# Each mark is a tiny raster glyph. The same vocabulary runs through the
# mountain hatching, pine branches, ground and individual project illustrations.
MARKS = {
    ".": ["0"], ":": ["0", " ", "0"], "'": [" 0", "0 "],
    "/": ["  0", "  0", " 0 ", " 0 ", "0  "],
    "\\": ["0  ", "0  ", " 0 ", " 0 ", "  0"],
    "|": ["0","0","0","0"], ",": [" 0"," 0","0 "],
    "^": [" 0 ", "0 0"], "v": ["0   0", " 0 0 ", "  0  "],
    "-": ["000"], "_": ["0000"], "~": [" 00  0","0  00 "],
    "+": ["  0  ","  0  ","00000","  0  ","  0  "],
    "*": ["0 0"," 0 ","0 0"], "#": [" 0 0 ","00000"," 0 0 ","00000"," 0 0 "],
    "=": ["0000","    ","0000"], ";": [" 0", "  ", " 0", "0 "],
}


def mark(d, char, x, y, colour, scale=1):
    for j, row in enumerate(MARKS[char]):
        for i, pixel in enumerate(row):
            if pixel != " ":
                xx, yy = int(x+i*scale), int(y+j*scale)
                d.rectangle((xx, yy, xx+scale-1, yy+scale-1), fill=colour)


def diamond(d, x, y, c, size=3):
    d.line((x-size,y,x+size,y), fill=c)
    d.line((x,y-size,x,y+size), fill=c)
    if size > 3:
        d.rectangle((x-1,y-1,x+1,y+1), fill=c)


def mountain(im, peaks, bottom, edge, cap, seed, detail=True):
    rng = random.Random(seed)
    d = ImageDraw.Draw(im)
    ys = []
    walk = 0
    for x in range(W):
        if x % 4 == 0:
            walk = max(-3, min(3, walk + rng.choice([-1, 0, 1])))
        ys.append(round(line_y(peaks, x) + walk))
    d.polygon([(x,y) for x,y in enumerate(ys)] + [(W,H),(0,H)], fill=bottom)
    for i in range(1, len(peaks)-1):
        a,y=peaks[i]
        prev,xnext=peaks[i-1],peaks[i+1]
        if prev[1] < y or xnext[1] < y:
            continue
        depth = min(48, max(12, round((prev[1]-y)*.68)))
        # Lit faces break into angular spurs, with intermittent glyph highlights.
        face=[(a,y+1),(a-3,y+8),(a-1,y+12),(a-9,y+20),(a-8,y+24),
              (a-depth*.44,y+depth*.78),(a-depth*.55,y+depth),
              (a+4,y+depth*.54),(a+3,y+depth*.35),(a+8,y+depth*.36),
              (a+3,y+8),(a+7,y+10)]
        d.polygon(face,fill=mix(bottom,cap,.46))
        bx=a
        for j in range(2, depth, 3):
            bx -= rng.choice([0,1,2])
            if rng.random()<.76:
                mark(d,"/",bx,y+j,mix(cap,edge,rng.random()*.48))
            if j>6 and rng.random()<.55:
                mark(d,"/",bx+4+rng.randrange(8),y+j,mix(edge,cap,.25))
    for x in range(3, W-4, 4):
        y=ys[x]
        if detail and rng.random() < .60:
            slope = ys[min(W-1,x+5)]-y
            ch="/" if slope < -2 else ("\\" if slope>2 else "_")
            mark(d,ch,x,y+1,mix(edge,cap,rng.random()*.45))
    for _ in range(2200 if detail else 940):
        x=rng.randrange(W)
        depth=int(rng.expovariate(.068))
        if depth<3 or depth>68: continue
        y=ys[x]+depth
        slope = ys[min(W-1,x+6)]-ys[x]
        ch=rng.choice([".",".",":","/","'"] if slope<=0 else [".","\\","'",":"])
        mark(d,ch,x,y,mix(bottom,edge,rng.uniform(.22,.66)*(1-.006*depth)))


def pine(d, x, base, h, colours, seed):
    rng=random.Random(seed)
    shade, middle, lit=colours
    top=base-h
    trunk=max(1,int(h*.035))
    d.rectangle((int(x-trunk),int(top+h*.32),int(x+trunk),int(base)),fill=shade)
    levels=6 if h>43 else 4
    for level in range(levels):
        f=level/(levels-1)
        y=top+h*(.03+f*.63)
        by=round(top+h*(.24+f*.67))
        half=max(2,round(h*(.052+f*.175)))
        dx=rng.choice([-1,0,1])
        points=[(x+dx,y-2),(x+half*.3,y+(by-y)*.36),(x+half*.18,y+(by-y)*.36),
                (x+half*.62,y+(by-y)*.79),(x+half*.54,y+(by-y)*.79),
                (x+half,by),(x+half*.40,by-1),(x+half*.53,by+2),
                (x,by),(x-half*.60,by+3),(x-half*.46,by),
                (x-half,by+1),(x-half*.62,by-3),(x-half*.72,by-3)]
        d.polygon(points,fill=shade)
        d.polygon([(x+dx,y-1),(x-1,y+(by-y)*.42),(x+half*.14,by-2),
                   (x-half*.46,by-1),(x-half*.39,by-3),(x-half,by)],fill=middle)
        if h>=30:
            amt=max(1,int(half*.38))
            for _ in range(amt):
                yy=rng.randint(int(y+2),max(int(y+2),by))
                span=(yy-y)/max(1,by-y)*half
                xx=x-rng.uniform(span*.25,span*.88)
                mark(d,rng.choice(["/","'","_","-"] if h>60 else ["'","-","."]),
                     int(xx),yy,mix(middle,lit,rng.uniform(.30,.92)))
    if h>65:
        for j in range(3,max(4,int(h*.19)),6):
            d.line((x-1,base-j,x+1,base-j-1),fill=middle)


HERO = [
"       11111         ",
"      12333311       ",
"     1234443221      ",
"    123445443221     ",
"   1234444433211     ",
"   1244433222211     ",
"   1343221111151     ",
"  1232211551511      ",
"   121115aa1551      ",
"    1221666551       ",
"   1bb77777661       ",
"  1bcb276666221      ",
"  1bcb2776223221     ",
"  1bbb2342222321   71",
"  11b2344232b261  711",
"   1223443221661571  ",
"   122343322116671   ",
"  123234432211 71    ",
"  122322322211 71    ",
" 122321111221  71    ",
"  1115b51b551 71     ",
"    155115511 71     ",
"   1665116551 71     ",
"   1111111111 71     "]
HERO_COLOURS={"1":"#141e20","2":"#2e5246","3":"#46846b","4":"#68ad81","5":"#42382d","6":"#916344","7":"#ca8f55","a":"#ffda96","b":"#543e32","c":"#826245"}


def sprite(d, rows, colours, x, y, scale=1):
    for j,row in enumerate(rows):
        for i,k in enumerate(row):
            if k not in colours: continue
            a,b=round(x+i*scale),round(y+j*scale)
            d.rectangle((a,b,round(x+(i+1)*scale)-1,round(y+(j+1)*scale)-1), fill=colours[k])


def tent(d):
    a,b,c,e=(713,207),(755,198),(799,254),(745,270)
    d.polygon([a,b,c,e],fill="#98623e")
    d.polygon([a,(736,202),(777,260),e],fill="#b17d4a")
    d.polygon([a,(683,264),e],fill="#c49459")
    d.polygon([(709,221),(686,262),(737,266)],fill="#372f2c")
    d.polygon([(710,226),(695,261),(736,264)],fill="#1e2426")
    d.polygon([a,(706,228),(701,245),(681,266),(685,253)],fill="#f0bc74")
    d.polygon([a,(727,238),(729,250),(742,269),(748,269)],fill="#ce9958")
    d.polygon([(755,198),(799,254),(789,257),(768,222)],fill="#775039")
    rng=random.Random(313)
    for i in range(210):
        t,u=rng.uniform(.04,.96),rng.uniform(.04,.96)
        x=(1-u)*((1-t)*a[0]+t*b[0])+u*((1-t)*e[0]+t*c[0])
        y=(1-u)*((1-t)*a[1]+t*b[1])+u*((1-t)*e[1]+t*c[1])
        mark(d,rng.choice([".",".","'","\\",":","-"]),x,y,rng.choice(["#d49857","#875a3b","#a36b40","#b47e4b"]))
    d.line([a,b],fill="#ebbb78",width=2)
    d.line([(734,204),(754,232),(771,262)],fill="#765338",width=1)
    for x,y in [(711,206),(754,197)]:
        d.line((x-2,y-2,x+2,y+2),fill="#d2ae77",width=1)
    for start,end in [((714,208),(668,270)),((746,267),(761,277)),((762,207),(810,261))]:
        d.line([start,end],fill="#aa9467")
        x,y=end
        d.line((x,y-2,x-2,y+2),fill="#b47b4d",width=2)
    d.line([(683,266),(746,271),(799,255)],fill="#4c4535",width=2)


# The same terrain, camp and path share one coordinate system in all four scenes.
# Each row of a forest palette represents shadow, midtone and lit tips.
LIGHT = {
    "morning": {
        "sky": ("#86b6d7", "#ffd1a1", "#ffe5b4"),
        "cloud": ("#e8b396", "#ffdbb3", "#fff2cd"),
        "ridges": (("#948898", "#c0968a", "#fff0c5"), ("#64778a", "#9e8e89", "#ffcc94")),
        "trees": (("#657c7f", "#818e82", "#bdad88"), ("#486866", "#647d67", "#caba7a"),
                  ("#315857", "#487257", "#9aab6b"), ("#214844", "#3d6149", "#a2a85e"),
                  ("#173d3c", "#325c44", "#9aa360")),
        "grass": ("#98a868", "#466b49", "#c49154", "#deaa71"),
        "light": "#ffe4a2",
    },
    "day": {
        "sky": ("#579bd0", "#acd9ec", "#deebdb"),
        "cloud": ("#9ecce3", "#daedf1", "#fffdf0"),
        "ridges": (("#799db0", "#9fbfcb", "#f6f8eb"), ("#507d94", "#78a0ab", "#daeee0")),
        "trees": (("#4d847c", "#6e9a7c", "#99be89"), ("#336c5c", "#47895b", "#96bb75"),
                  ("#255844", "#357753", "#82b468"), ("#164d41", "#2e714d", "#8bbd63"),
                  ("#103d36", "#2e5e43", "#70a652")),
        "grass": ("#80af54", "#366743", "#b89c54", "#d5ad6f"),
        "light": "#f7fcd5",
    },
    "sunset": {
        "sky": ("#664f87", "#ef8071", "#ffc466"),
        "cloud": ("#955877", "#c56a70", "#ffa275"),
        "ridges": (("#8b5773", "#c17073", "#ffd38b"), ("#604666", "#976071", "#ffac6c")),
        "trees": (("#5d4260", "#795069", "#b97965"), ("#43374e", "#67465b", "#bd785a"),
                  ("#302e40", "#4e374b", "#925957"), ("#242836", "#433142", "#9b5945"),
                  ("#1c2330", "#36293b", "#784449")),
        "grass": ("#806141", "#3a3441", "#af603c", "#bc7645"),
        "light": "#ffb458",
    },
    "night": {
        "sky": ("#0e1327", "#222947", "#4a4664"),
        "cloud": ("#282c49", "#323654", "#414569"),
        "ridges": (("#393f61", "#525c7b", "#bfc4d6"), ("#293952", "#485e7a", "#94a5b2")),
        "trees": (("#2e3f4c", "#374b55", "#526467"), ("#223a40", "#2a4748", "#49625b"),
                  ("#1b3336", "#22423f", "#405d51"), ("#182c30", "#24443f", "#4c6d58"),
                  ("#132a2d", "#1f3d39", "#50705c")),
        "grass": ("#314735", "#172b2c", "#8c633c", "#68543f"),
        "light": "#e1d8bd",
    },
}


def draw_cloud(draw, x, y, size, tones, rng):
    """A stepped cloud with broken horizontal edges and three layers of light."""
    lobes = [(-9, 5, 10), (1, 11, 11), (15, 19, 14), (32, 13, 10), (41, 7, 11), (53, 4, 9)]
    for layer, colour in enumerate(reversed(tones)):
        base = y + layer * size * 2
        for left, rise, width in lobes:
            cx = x + left * size + layer * size * 2
            for step in range(0, rise, 2):
                span = round(width * size * (1 - (1 - (step + 1) / rise)**2)**.5)
                top = round(base - (rise - step) * size * (.98 - layer * .18))
                draw.rectangle((int(cx - span),top,int(cx + span),int(base)), fill=colour)
        for _ in range(8):
            line_x = x + rng.randint(-32, 53) * size
            line_y = base - rng.randint(0, 3)
            draw.line((line_x, line_y, line_x + rng.randint(6, 22)*size, line_y), fill=colour)
    for _ in range(17):
        xx = x + rng.randint(-22, 51)*size
        yy = y + rng.randint(-3, 5)
        mark(draw, rng.choice([".", "-", "_"]), xx, yy, rng.choice(tones))


def sky(im, phase, colours):
    rng = random.Random(381)
    top, middle, horizon = colours["sky"]
    draw = ImageDraw.Draw(im)
    for y in range(202):
        if y < 78:
            tone = mix(top, middle, y/78)
        else:
            tone = mix(middle, horizon, min(1, (y-78)/55))
        draw.line((0,y,W,y), fill=tone)
    if phase == "night":
        for i in range(237):
            x, y = rng.randrange(W), rng.randint(2,148)
            colour = rng.choice(["#9191b5", "#687098", "#d8cdb8", "#8d95af", "#f6dda2"])
            if i % 23 == 0:
                diamond(draw,x,y,colour,rng.choice([2,3]))
            else:
                draw.point((x,y),fill=colour)
        for x,y in [(537,40),(812,26),(746,80),(498,78),(873,87),(634,69)]:
            diamond(draw,x,y,"#e3d9bb",3)
    else:
        clusters = {
            "morning": [(397,69,1.25),(476,81,.56),(582,25,.56),(752,64,1.05),(851,36,.82)],
            "day": [(407,45,1.6),(519,66,.9),(730,94,.64),(797,54,1.56),(856,74,.65)],
            "sunset": [(410,57,1.42),(524,65,.6),(613,30,1),(768,35,.52),(844,63,.84)],
        }
        for x,y,size in clusters[phase]:
            draw_cloud(draw,x,y,size,colours["cloud"],rng)
    for _ in range(32):
        x0,y0 = rng.randint(265,899),rng.randint(62,135)
        for j in range(rng.randint(2,5)):
            x,y=x0+rng.randint(-26,25),y0+rng.randint(-3,3)
            if 0<=x<W:
                colour=mix(im.getpixel((x,y)),rng.choice(colours["cloud"]),.48)
                draw.line((x,y,x+rng.randint(5,30),y),fill=colour)


def create_world(phase):
    colours = LIGHT[phase]
    im=Image.new("RGB",(W,H))
    p=im.load()
    rng=random.Random(63)
    sky(im,phase,colours)
    sky_layer = im.copy()
    mountain(im,[(-20,181),(71,134),(117,159),(182,122),(268,174),(352,131),(409,156),
                 (448,134),(492,160),(552,112),(584,129),(625,82),(646,108),(667,119),
                 (682,141),(719,111),(743,130),(777,94),(808,128),(842,116),(906,150)],
             *colours["ridges"][0],22)
    mountain(im,[(-10,158),(41,141),(100,182),(195,159),(269,182),(337,136),(366,153),
                 (389,147),(435,177),(486,142),(515,153),(545,131),(566,148),(605,156),
                 (635,143),(667,164),(694,139),(717,149),(743,130),(775,156),(813,153),
                 (854,121),(910,151)],*colours["ridges"][1],185)
    # A broken watchtower sits on the far ridge.
    d=ImageDraw.Draw(im)
    d.polygon([(532,169),(534,147),(533,147),(533,142),(535,142),(535,145),(537,145),(537,142),
               (539,142),(539,145),(541,145),(541,141),(543,141),(543,146),(542,147),(544,168)],fill=colours["trees"][1][0])
    d.rectangle((537,150,538,153),fill=colours["light"])
    d.line((540,141,540,131),fill="#37434f")
    d.polygon([(541,131),(550,133),(541,135)],fill="#bd6847")
    forest=rng
    for band,(ground,low,hi) in enumerate([(203,12,36),(217,22,53),(240,23,77)]):
        needles = colours["trees"][band]
        x=-8
        while x<W+25:
            by=ground+6*sin(x/65+band*.8)+4*cos(x/34)
            height=forest.randint(low,hi)*(.81+.16*cos(x/71+band))
            pine(d,x,int(by),height,needles,forest.randrange(50000))
            x+=forest.randint(7,14) if band<2 else forest.randint(12,22)
        line=[(x,round(ground+6*sin(x/65+band*.8)+4*cos(x/34)-3)) for x in range(0,W+2,3)]
        d.polygon(line+[(W,H),(0,H)],fill=needles[0])
    # Individual foreground evergreens frame the clearing.
    for i,(x,y,h) in enumerate([(431,253,62),(467,253,86),(521,253,64),(567,257,51),(822,253,91),(871,266,128),(895,257,82)]):
        pine(d,x,y,h,colours["trees"][3],510+i)
    # Meadow ground and a curling, worn trail. Both use pixel-scale shading.
    contour=[(-4,239),(95,233),(167,249),(250,235),(342,235),(427,256),(504,252),
             (572,242),(639,252),(687,243),(728,242),(783,249),(844,237),(902,243)]
    far,near,hearth,earth=colours["grass"]
    for x in range(W):
        horizon=round(line_y(contour,x)+1.6*sin(x/14)+1.2*sin(x/8))
        for y in range(horizon,H):
            depth=(y-horizon)/(H-horizon)
            base=mix(far,near,depth)
            ground=sin(x*.044+y*.15)*.025+sin(x*.11-y*.43)*.012
            light=exp(-(((x-659)/93)**2+((y-274)/22)**2))
            trail_center=path_x(y)
            trail_width=max(0, (y-255)*.31+9)
            trail=0
            if y>=252 and trail_width>0:
                trail=max(0,min(1,(trail_width-abs(x-trail_center)+2.4*sin(x/4+y/3))/7))
            sunlight = max(0, sin(x*.046 + y*.17) * .10 + sin(x*.063-y*.26)*.045)
            if phase != "night":
                base = mix(base, colours["light"], sunlight)
            c=mix(base,hearth,light*.74+ground)
            c=mix(c,earth,.78*trail)
            p[x,y]=c
    for i in range(7300):
        x,y=rng.randrange(W),rng.randint(240,H-1)
        if y < line_y(contour,x)+3: continue
        base=p[x,y]; v=rng.uniform(.16,.45)
        ch=rng.choice([".",".","'","-","_",",","."])
        mark(d,ch,x,y,mix(base,rng.choice([near,far,colours["light"],colours["trees"][4][0]]),v))
    # Larger pines frame the meadow on both sides.
    for i,(x,y,h) in enumerate([(35,266,90),(9,271,141),(845,258,144),(901,270,181)]):
        pine(d,x,y,h,colours["trees"][4],201+i)
    ground_shadow=mix(near,"#111827",.49)
    d.polygon([(681,265),(742,276),(809,260),(795,251),(732,245)],fill=ground_shadow)
    tent(d)
    d.ellipse((612,267,652,275),fill=ground_shadow)
    sprite(d,HERO,HERO_COLOURS,620,235,1.5)
    # Firelight on a ring of split logs and pale stones.
    for i in range(120):
        x,y=round(rng.gauss(661,15)),round(rng.gauss(272,3.8))
        if (x-661)**2/650+(y-272)**2/35>1: continue
        mark(d,rng.choice([".","-","'"]),x,y,rng.choice(["#8a6b42","#ad7f47","#6d6142"]))
    d.ellipse((648,266,675,275),fill="#312d29")
    for i,(ox,oy) in enumerate([(-13,0),(-11,-4),(-4,-5),(5,-5),(11,-3),(14,1),(7,4),(-2,5),(-10,3)]):
        x,y=661+ox,269+oy
        d.polygon([(x-2,y),(x,y-2),(x+3,y-2),(x+4,y),(x+2,y+2),(x-1,y+1)],fill=rng.choice(["#787666","#8c7b63","#786d5b"]))
        d.line((x-1,y-1,x+2,y-1),fill="#a99775")
    d.line((651,270,671,266),fill="#553e30",width=3)
    d.line((654,266,670,271),fill="#b87a42",width=2)
    # A still flame makes the base scene complete without JavaScript.
    fire(d,661,268)
    scene = text_render(im,phase,sky_layer)
    filename = "overworld.png" if phase=="night" else f"overworld-{phase}.png"
    scene.save(OUT/filename,optimize=True)


def text_render(scene,phase,sky_layer):
    """Typeset the physical landscape on a character grid, keeping the sky open.

    Silhouettes form a subdued underpainting. Local light, surface direction and
    material select each actual punctuation mark used for the visible texture.
    """
    out=scene.copy()
    draw=ImageDraw.Draw(out)
    source=scene.load()
    open_sky=sky_layer.load()
    rng=random.Random(304)
    for y in range(2,H-5,6):
        for x in range(1,W-5,5):
            sample=source[x+2,y+2]
            r,g,b=sample
            if y>245 and (y>273 or x<674 or x>805):
                continue
            if 614<x<679 and 229<y<277:
                continue
            if y < 72 or sample==open_sky[x+2,y+2]:
                continue
            cloth=678<x<804 and 194<y<271 and r>g+21 and g>b+13
            wood=y>133 and g-r>=9 and b<g+4
            rock=70<y<197 and b>r and b>=g+4 and max(r,g,b)<201
            if phase=="sunset":
                wood = 149<y<248 and b>g and r<110
                rock = 70<y<159 and b>g and r<164
            if not any((cloth,wood,rock)):
                continue
            # Retain fine outlines in material boundaries.
            for j in range(6):
                for i in range(5):
                    c=source[x+i,y+j]
                    if sum(abs(c[k]-sample[k]) for k in range(3)) < (42 if cloth else 30):
                        out.putpixel((x+i,y+j),mix(c,"#101522",.27 if phase=="night" or cloth else .12))
            if cloth:
                ch=rng.choice(["/","\\","/","=",":","#",".","'"] if x>718 else ["/","/","|",":","="])
                colour=mix(sample,"#ffce86",.40) if rng.random()>.11 else mix(sample,"#483c32",.70)
            elif wood:
                brightness=(g-42)/40
                if rng.random() > .34+max(0,min(.58,brightness*.65)):
                    continue
                if g<54: ch=rng.choice([".",":","'",","])
                else: ch=rng.choice(["/","\\","/","^","|","'"])
                tint = LIGHT[phase]["trees"][2][2]
                colour=mix(sample,tint,.19+max(0,min(.42,brightness*.34)))
            else:
                if rng.random() < (.36 if r<49 else .17):
                    continue
                across=source[min(W-1,x+6),y+2]
                if r>=60:
                    ch="/" if sum(across)<sum(sample) else "\\"
                    if rng.random()<.32:ch=rng.choice(["#","+","^",":"])
                else:
                    ch=rng.choice([".",":","'",",","/","\\"])
                colour=mix(sample,LIGHT[phase]["ridges"][0][2],.21+(.12 if r>61 else 0))
            mark(draw,ch,x,y,colour)
    return out


def path_x(y):
    return 657-(y-263)*.93+12*sin((y-253)/14)


def fire(d,x,y):
    d.polygon([(x-7,y),(x-8,y-5),(x-5,y-11),(x-5,y-7),(x-1,y-15),
               (x+1,y-22),(x+5,y-15),(x+3,y-11),(x+6,y-13),(x+9,y-6),(x+6,y)], fill="#db733d")
    d.polygon([(x-5,y-1),(x-4,y-6),(x-1,y-10),(x+1,y-14),(x+4,y-8),(x+4,y-5),(x+6,y-6),(x+4,y)],fill="#ffb74f")
    d.polygon([(x-2,y),(x-2,y-4),(x+1,y-8),(x+3,y-3),(x+2,y)],fill="#ffeab0")


# Project illustrations share a raster grid with the world, but each has a
# distinct visual subject and palette.
def plate(w,h,base,light,seed):
    im=Image.new("RGB",(w,h)); d=ImageDraw.Draw(im); rng=random.Random(seed)
    for y in range(h):
        for x in range(w):
            glow=exp(-(((x-w*.49)/(w*.34))**2+((y-h*.55)/(h*.68))**2))
            im.putpixel((x,y),mix(base,light,.7*glow))
    for i in range(int(w*h/47)):
        x,y=rng.randrange(w),rng.randrange(h)
        d.point((x,y),fill=mix(im.getpixel((x,y)),light,rng.uniform(.25,.56)))
    return im,d,rng


def news_plate():
    """An evening market paper with two columns of type and a price chart."""
    im,d,r=plate(300,112,"#101d31","#345673",73)
    for row in range(6):
        y=16+16*row
        for side in (0,212):
            for i in range(5):
                x=side+7+17*i+r.randrange(5)
                mark(d,r.choice(["+",".","=","-",":"]),x,y,r.choice(["#355374","#436783"]))
    for x,y in [(39,68),(69,19),(209,76),(237,34),(268,82)]:
        diamond(d,x,y,"#81abb8",2)
    # A folded sheet with a curled page edge.
    d.rectangle((94,88,211,94),fill="#1d3245")
    d.rectangle((109,14,207,88),fill="#0c1d2d")
    d.rectangle((112,17,204,85),fill="#7397af")
    d.polygon([(96,22),(192,22),(192,80),(196,86),(202,89),(101,89),(96,84)],fill="#c6d5d0",outline="#203342")
    d.line([(97,83),(97,23),(191,23)],fill="#f8edd0",width=2)
    d.line([(102,88),(201,88),(205,84),(205,19)],fill="#69869d",width=2)
    d.rectangle((103,29,185,40),fill="#36546a")
    alphabet={"N":("10001","11001","10101","10011","10001"),
              "E":("11111","10000","11110","10000","11111"),
              "W":("10001","10001","10101","10101","01010"),
              "S":("01111","10000","01110","00001","11110")}
    for j,k in enumerate("NEWS"):
        for row,line in enumerate(alphabet[k]):
            for col,bit in enumerate(line):
                if bit=="1":
                    x=118+14*j+2*col
                    d.line((x,32+row,x+1,32+row),fill="#fdf2d3")
    d.line((103,44,185,44),fill="#637e93")
    d.rectangle((103,49,143,73),fill="#466883")
    for x,y in [(107,66),(113,61),(119,64),(125,57),(131,60),(137,53)]:
        d.rectangle((x,y,x+3,71),fill="#7bb4bf")
    d.line([(105,64),(112,58),(119,62),(125,54),(131,57),(140,49)],fill="#ffcc7a",width=2)
    for row in range(7):
        x,y=150,49+row*4
        d.line((x,y,185-r.randint(0,7),y),fill="#5b7587",width=2 if row==0 else 1)
    for y in (78,82):
        for x in (103,132,161):
            d.line((x,y,x+r.randint(18,24),y),fill="#7993a0")
    for i in range(60):
        x,y=r.randint(98,190),r.randint(24,84)
        if im.getpixel((x,y))==rgb("#c6d5d0"):
            mark(d,".",x,y,"#8ea7ae")
    im.save(OUT/"news.png",optimize=True)


def post_plate():
    """A sealed letter moving between signal towers."""
    im,d,r=plate(300,112,"#1d2033","#774456",111)
    for i in range(60):
        x,y=r.randrange(299),r.randrange(110)
        mark(d,r.choice([".","'","-","~"]),x,y,r.choice(["#734755","#916171","#4c3b51"]))
    for x,y in [(51,27),(96,74),(195,36),(230,81),(143,19)]:
        diamond(d,x,y,"#d89e8f",2)
    for x,y,w in [(59,40,45),(33,56,51),(69,59,40),(75,67,28),(78,47,39)]:
        d.line((x,y,x+w,y),fill="#ad7280")
    d.rectangle((113,37,191,85),fill="#2c2132")
    d.rectangle((111,31,189,80),fill="#ba8467",outline="#f4d29d",width=2)
    d.polygon([(112,78),(149,50),(187,78)],fill="#deb181")
    d.line([(113,78),(149,51),(187,78)],fill="#ffe4ae",width=2)
    d.polygon([(111,33),(189,33),(151,64)],fill="#93534d")
    d.polygon([(111,32),(189,32),(151,60)],fill="#f3cfa1")
    d.line([(111,32),(189,32)],fill="#ffedbf",width=2)
    for radius,c in [(10,"#743c40"),(9,"#b04a40"),(7,"#ea7855"),(6,"#c35841")]:
        d.ellipse((150-radius,58-radius,150+radius,58+radius),fill=c)
    d.polygon([(150,53),(153,58),(150,63),(147,58)],fill="#ffd193")
    im.save(OUT/"outreach.png",optimize=True)


def market_plate():
    w,h=300,112
    im,d,r=plate(w,h,"#102024","#2b4c44",41)
    for x in range(7,w,16):
        for y in range(7,h,13):
            mark(d,"+",x,y,"#2c4842") if (x+y)%4==0 else d.point((x,y),fill="#416158")
    for level,col in [(75,"#25483e"),(88,"#1e3731")]:
        points=[(x,level+int(8*sin(x/17)+7*cos(x/8))) for x in range(0,w+5,3)]
        d.polygon(points+[(w,h),(0,h)],fill=col)
    vals=[74,78,69,65,69,60,65,71,64,56,60,51,48,53,58,47,38,42,34,37,30,23,27,19]
    for i,val in enumerate(vals):
        x=23+i*10; last=vals[max(i-1,0)]
        up=val<last
        tone="#9dd29e" if up else "#678c78"
        v=r.randint(4,9)
        d.line((x,min(last,val)-v,x,max(last,val)+r.randint(3,8)),fill=tone)
        d.rectangle((x-2,min(last,val),x+2,max(last,val)+2),fill=tone if up else "#405b50",outline=tone)
    points=[(18+i*4,round(93-i*.83+4*sin(i/3.6))) for i in range(65)]
    d.line(points,fill="#d4b87c",width=1)
    for _ in range(85):
        x,y=r.randrange(w),r.randint(90,111)
        mark(d,r.choice(["'",".","/","-"]),x,y,"#395749")
    for x,y in [(24,32),(160,17),(268,42)]:
        diamond(d,x,y,"#a2ba8d",2)
    im.save(OUT/"market.png",optimize=True)


def crystal_plate():
    w,h=300,112
    im,d,r=plate(w,h,"#1d1b31","#443955",52)
    for i in range(115):
        x,y=r.randrange(w),r.randrange(h)
        if i%11==0: diamond(d,x,y,"#9386b2",2)
        else: d.point((x,y),fill=r.choice(["#6c6087","#554f72","#8a779d"]))
    cx,cy=151,55
    def orbit(angle,front):
        points=[]
        for i in range(260):
            t=i*2*pi/259
            x=80*cos(t); y=17*sin(t)
            xx=round(cx+x*cos(angle)-y*sin(angle)); yy=round(cy+x*sin(angle)+y*cos(angle))
            if (sin(t)>0)==front: points.append((xx,yy))
            elif len(points)>1:
                d.line(points,fill="#af97cd" if front else "#66577e"); points=[]
        if len(points)>1: d.line(points,fill="#af97cd" if front else "#66577e")
    orbit(-.19,False); orbit(.26,False)
    top=(149,14); l=(121,49); mid=(150,61); rr=(179,49); low=(150,94)
    for coords,c in [([top,l,mid],"#ab97cb"),([top,mid,rr],"#796c9e"),([l,mid,low],"#635682"),([mid,rr,low],"#8b76ab")]:
        d.polygon(coords,fill=c)
    d.line([l,top,rr,low,l,mid,rr],fill="#d4bfe7",width=1)
    d.line([top,mid,low],fill="#e0cdf0")
    d.line([(142,30),(132,47),(142,51)],fill="#e1cde8")
    for i in range(75):
        x,y=r.randrange(131,171),r.randrange(25,84)
        if abs(x-150)/22+abs(y-54)/40<.94:
            mark(d,r.choice([".","'",":"]),x,y,r.choice(["#c2acd7","#b5a0cb","#a594bd"]))
    orbit(-.19,True); orbit(.26,True)
    for x,y in [(75,68),(227,74),(211,36)]:
        d.rectangle((x-2,y-2,x+2,y+2),fill="#c0abd6"); d.point((x-2,y-2),fill="#514463")
    diamond(d,189,22,"#ddd0df",3)
    im.save(OUT/"quantum.png",optimize=True)


def map_plate():
    w,h=300,112
    im,d,r=plate(w,h,"#281d20","#594132",62)
    for j in range(8):
        points=[(x,round(13*j+7*sin(x/20+j*.7)+2*cos(x/5))) for x in range(0,w,2)]
        d.line(points,fill="#463332")
    # Four folds of a traveller's map.
    folds=[[(66,35),(107,24),(107,84),(66,96)],[(107,24),(146,33),(146,92),(107,84)],
           [(146,33),(185,22),(185,80),(146,92)],[(185,22),(216,30),(216,86),(185,80)]]
    for coords,c in zip(folds,["#b38c61","#8c684d","#b68d63","#886648"]):
        d.polygon(coords,fill=c); d.line(coords+[coords[0]],fill="#c4a276")
    for i in range(110):
        x,y=r.randint(69,211),r.randint(26,92)
        if im.getpixel((x,y)) in [rgb(c) for c in ["#b38c61","#8c684d","#b68d63","#886648"]]:
            mark(d,r.choice([".","'",".","-"]),x,y,"#9a7655")
    for x,y in [(77,51),(85,44),(91,50),(156,50),(164,46),(174,49),(121,69),(127,74)]:
        d.line([(x-3,y+3),(x,y-3),(x+4,y+3)],fill="#64543f",width=1)
    route=[(78,76),(91,64),(104,68),(116,56),(131,60),(141,55),(151,58),(162,65),(180,58)]
    for a,b in zip(route,route[1:]):
        for j in range(0,10,4):
            px=a[0]+(b[0]-a[0])*j/10; py=a[1]+(b[1]-a[1])*j/10
            d.line((px,py,px+1,py),fill="#684937",width=2)
    x,y=179,58
    d.line((x-3,y-3,x+3,y+3),fill="#924d3b",width=2);d.line((x-3,y+3,x+3,y-3),fill="#924d3b",width=2)
    # Brass pocket compass, set partly over the folded map.
    x,y=208,72
    d.ellipse((x-3,y-27,x+4,y-20),outline="#cb9b5f",width=2)
    for radius,c in [(21,"#573f32"),(19,"#c89a60"),(16,"#765e45"),(14,"#393835")]:
        d.ellipse((x-radius,y-radius,x+radius,y+radius),fill=c)
    for i in range(8):
        a=i*pi/4;d.point((int(x+11*cos(a)),int(y+11*sin(a))),fill="#d7b17e")
    d.polygon([(x+7,y-12),(x+3,y+2),(x-3,y-1)],fill="#efd09a")
    d.polygon([(x-7,y+12),(x+3,y+2),(x-3,y-1)],fill="#c27a56")
    for x,y in [(43,27),(239,31),(255,85)]: diamond(d,x,y,"#ae8d70",2)
    im.save(OUT/"campus.png",optimize=True)


def portrait():
    im,d,r=plate(80,84,"#17282c","#3b4f3e",89)
    for i in range(38):
        x,y=r.randrange(80),r.randrange(84)
        mark(d,r.choice([".","'",".","-"]),x,y,"#456151")
    d.ellipse((14,68,65,75),fill="#263a33")
    sprite(d,HERO,HERO_COLOURS,16,10,2.6)
    im.save(OUT/"wanderer.png",optimize=True)


if __name__=="__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    for phase in LIGHT:
        create_world(phase)
    news_plate()
    post_plate()
    market_plate()
    crystal_plate()
    map_plate()
    portrait()
