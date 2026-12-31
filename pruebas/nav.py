import http.server,threading,functools
from playwright.sync_api import sync_playwright
from PIL import Image
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
    def end_headers(s): s.send_header('Cache-Control','no-store'); super().end_headers()
def sirve(p):
    s=http.server.ThreadingHTTPServer(('127.0.0.1',p),functools.partial(H,directory='/home/claude/plata')); threading.Thread(target=s.serve_forever,daemon=True).start()
def abre(p,**k):
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); c=b.new_context(viewport={'width':390,'height':844},reduced_motion='reduce',timezone_id='Europe/Madrid',locale='es-ES',device_scale_factor=1.5,**k); g=c.new_page()
    g.on('pageerror',lambda e: print('ERROR',str(e)[:400])); g.on('console',lambda m: m.type=='error' and 'cartas.json' not in m.text and '404' not in m.text and print('CONSOLA',m.text[:300])); return b,g
def hoja(l,o,h=1600):
    I=[Image.open(x).convert('RGB') for x in l]; I=[i.resize((int(i.width*h/i.height),h)) if i.height>0 else i for i in I]; W=sum(i.width for i in I)+12*(len(I)-1); R=Image.new('RGB',(W,h),'white'); x=0
    for i in I: R.paste(i,(x,0)); x+=i.width+12
    R.save(o)
