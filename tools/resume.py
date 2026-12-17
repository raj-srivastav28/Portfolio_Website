"""Create the site's single-page, text-selectable CV using ReportLab."""
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

ROOT=Path(__file__).resolve().parents[1]
FAMILIES=Path(__file__).resolve().parent/"font-sources"
for name,file in [("Body","dm-sans/DMSans_400Regular.ttf"),("Bold","dm-sans/DMSans_700Bold.ttf"),("Mono","dm-mono/DMMono_400Regular.ttf")]:
    pdfmetrics.registerFont(TTFont(name,str(FAMILIES/file)))
c=canvas.Canvas(str(ROOT/"assets/Raj_Srivastav_Resume.pdf"),pagesize=A4)
c.setTitle("Raj Srivastav | Résumé")
c.setAuthor("Raj Srivastav")
w,h=A4; left=49; right=w-49; y=h-52
ink="#1b272b"; sub="#3b484b"; rule="#b9c6bf"; green="#355b4c"

def text(s,x,baseline,size=10,font="Body",colour=ink):
    c.setFillColor(colors.HexColor(colour));c.setFont(font,size);c.drawString(x,baseline,s)

def body(s):
    global y
    style=ParagraphStyle("body",fontName="Body",fontSize=11.0,leading=16.5,textColor=colors.HexColor(sub))
    p=Paragraph(escape(s),style)
    _,height=p.wrap(right-left,500)
    p.drawOn(c,left,y-height);y-=height+5

def section(s):
    global y
    y-=16
    text(s.upper(),left,y,9.5,"Mono",green)
    span=pdfmetrics.stringWidth(s.upper(),"Mono",9.5)
    c.setStrokeColor(colors.HexColor(rule));c.setLineWidth(.65);c.line(left+span+13,y+3,right,y+3)
    y-=23

def item(title,description):
    global y
    text(title,left,y,11.7,"Bold");y-=6
    body(description);y-=14

text("Raj Srivastav",left,y,32,"Bold");y-=27
text("Economics & Quantitative Finance",left,y,14,"Body",green);y-=24
x=left
for name,url in [("Bhopal, India",None),("raj24@iiserb.ac.in","mailto:raj24@iiserb.ac.in"),
                 ("GitHub","https://github.com/raj-srivastav28"),("LinkedIn","https://in.linkedin.com/in/srivastav-raj")]:
    text(name,x,y,9.3,"Mono",sub)
    wide=pdfmetrics.stringWidth(name,"Mono",9.3)
    if url:c.linkURL(url,(x,y-2,x+wide,y+10),relative=0,thickness=0)
    x+=wide+17
y-=16
section("Education")
item("BS Economics  |  Indian Institute of Science Education and Research Bhopal",
     "2024 batch. Academic interests include econometrics, quantitative finance and portfolio construction.")
section("Selected research")
item("NIFTY market regime detection",
     "Investigate how a regime model changes exposure in a minute-level NIFTY futures strategy. A January–June 2026 replay of an opening-breakout variant lost 8.68% after costs with a revised risk switch, compared with 9.49% without it.")
item("Quantum portfolio optimisation  |  In progress",
     "Explore the Quantum Approximate Optimisation Algorithm (QAOA) for selecting assets under a portfolio budget. The research question is how candidate selections compare with a classical benchmark.")
item("Equity factor research",
     "Develop and evaluate equity signals in WorldQuant BRAIN, including analyst revisions, industry momentum and accounting measures. Examine turnover, industry exposure and regional robustness.")
section("Campus leadership")
item("Arbitrage  |  Club coordinator",
     "Helped prepare the Armageddon programme and budget at IISER Bhopal. The proposal covers a guest talk, an Estimathon, a simulated trading event and Market Maestro with the Coding Club.")
item("Computing and Networking Council  |  Core committee",
     "Contribute to student events, technical sessions and promotions at IISER Bhopal.")
section("Tools & methods")
body("Python, Stata, econometrics, backtesting, factor modelling and portfolio optimisation.")
assert y>40, "The résumé exceeds one page"
c.showPage();c.save()
