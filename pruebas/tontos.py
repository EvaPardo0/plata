# python3 pruebas/tontos.py — la caza de fallos tontos: textos rotos, cosas que se salen, dobles toques, deshacer
import sys,re; sys.path.insert(0,__file__.rsplit('/',1)[0])
from nav import *
sirve(8261); B='http://127.0.0.1:8261/'
mal=[0]
def ok(c,m):
    print('bien ' if c else 'FALLA',m)
    if not c: mal[0]+=1
MALAS=re.compile(r'\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b|\bInfinity\b|\bfalse\b|, ,|  +\.')
def limpio(g,d):
    t=g.inner_text('body'); m=MALAS.search(t)
    ok(not m, f'{d}: sin texto roto'+(f' → «{t[max(0,m.start()-45):m.end()+25]}»' if m else ''))
    ok(g.evaluate("document.documentElement.scrollWidth")<=390, f'{d}: nada se sale de ancho')
def cie(g): g.evaluate("document.querySelector('.sh')&&document.querySelector('#sc').click()")
SEGURAS=['porque','metrica','bot','luna','ciclov','retrato','punt','labinf','dias','ciclo','fechas','tension','prueba','manos','siento','nervios','suelto','probar','datos','cartas']
with sync_playwright() as p:
    for modo,ST in [('con datos','#demo'),('recién estrenada','#real')]:
        b,g=abre(p)
        if ST=='#real': g.add_init_script("localStorage['plata-estrenada']='1';localStorage['plata-regalo']='1'")
        g.goto(B+ST); g.wait_for_timeout(1400)
        for v,nom in [('hoy','Hoy'),('cuerpo','Cuerpo'),('lab','Farmacia'),('cartas','Cartas')]:
            g.evaluate(f"document.querySelector('#nav [data-k={v}]').click()"); g.wait_for_timeout(500); limpio(g,f'{modo}, {nom}')
        g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(300)
        g.evaluate("document.querySelector('.seg [data-k=noche]').click()"); g.wait_for_timeout(600); limpio(g,f'{modo}, Cuerpo › Noche')
        for v,desde in [('botica','lab'),('datos','cuerpo')]:
            g.evaluate(f"document.querySelector('#nav [data-k={desde}]').click()"); g.wait_for_timeout(400)
            g.evaluate(f"document.querySelector('[data-a=v][data-k={v}]')?.click()||document.querySelector('[data-a={v}]')?.click()"); g.wait_for_timeout(500); limpio(g,f'{modo}, {v}')
        # todas las hojas seguras que se alcanzan desde cada pantalla
        vistos=set()
        for v in ['hoy','cuerpo','noche','lab','botica','datos']:
            g.evaluate("document.querySelector('#nav [data-k=hoy]').click()"); g.wait_for_timeout(250)
            if v in ('cuerpo','lab','cartas'): g.evaluate(f"document.querySelector('#nav [data-k={v}]').click()")
            elif v=='noche': g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(350); g.evaluate("document.querySelector('.seg [data-k=noche]').click()")
            elif v=='botica': g.evaluate("document.querySelector('#nav [data-k=lab]').click()"); g.wait_for_timeout(350); g.evaluate("document.querySelector('[data-a=v][data-k=botica]')?.click()")
            elif v=='datos': g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(350); g.evaluate("document.querySelector('[data-a=datos]')?.click()")
            g.wait_for_timeout(450)
            for a,k in g.evaluate("[...document.querySelectorAll('[data-a]')].map(b=>[b.dataset.a,b.dataset.k||''])"):
                if a not in SEGURAS or (a,k) in vistos: continue
                vistos.add((a,k))
                sel='[data-a="%s"]'%a+('[data-k="%s"]'%k if k else '')
                try: g.evaluate("(s)=>{const e=document.querySelector(s); if(e) e.click()}", sel)
                except Exception as e: print('   (no se pudo abrir',a,k,'→',str(e)[:90]); continue
                g.wait_for_timeout(260)
                if g.query_selector('.sh'):
                    t=g.inner_text('.sh'); m=MALAS.search(t)
                    if m: ok(False,f'{modo}, hoja {a}:{k} → «{t[max(0,m.start()-40):m.end()+20]}»')
                    if g.evaluate("document.documentElement.scrollWidth")>390: ok(False,f'{modo}, hoja {a}:{k} se sale de ancho')
                    if g.locator('.sh .cx').count()!=1: ok(False,f'{modo}, hoja {a}:{k} sin equis de cerrar')
                    cie(g); g.wait_for_timeout(120)
        ok(True,f'{modo}: {len(vistos)} hojas abiertas y revisadas')
        b.close()
    # dobles toques y deshacer
    b,g=abre(p); g.goto(B+'#demo'); g.wait_for_timeout(1400)
    g.evaluate("document.querySelector('#nav [data-k=lab]').click()"); g.wait_for_timeout(400)
    for _ in range(3): g.evaluate("document.querySelector('[data-a=toma][data-k=\"Café\"]').click()")
    g.wait_for_timeout(500)
    g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(500)
    n=g.locator('.log .qx').count(); ok(n>=3,'tres toques seguidos apuntan tres cafés: %d líneas'%n)
    for i in range(3): g.click('.log .qx >> nth=-1'); g.wait_for_timeout(350)
    ok(g.locator('.log .qx').count()==n-3,'y se pueden quitar los tres')
    g.click('#to button'); g.wait_for_timeout(400); ok(g.locator('.log .qx').count()==n-2,'deshacer devuelve solo el último')
    ok('Devuelta' in g.inner_text('#to'),'y lo dice')
    ok(g.evaluate("document.documentElement.scrollWidth")<=390,'el aviso con botón no se sale')
    # atrás a lo bestia
    g.evaluate("document.querySelector('#nav [data-k=hoy]').click()"); g.wait_for_timeout(400)
    g.evaluate("document.querySelector('#nav [data-k=lab]').click()"); g.wait_for_timeout(400)
    g.evaluate("document.querySelector('[data-a=v][data-k=botica]').click()"); g.wait_for_timeout(400); g.click('[data-a=bot][data-k=cafe]'); g.wait_for_timeout(300)
    for _ in range(2): g.go_back(); g.wait_for_timeout(350)
    ok(g.locator('#nav').count()==1 and not g.query_selector('.sh'),'atrás varias veces: cierra la ficha, sale de la botica y vuelve al inicio')
    g.go_back(); g.wait_for_timeout(250); ok('salir de Plata' in g.inner_text('#to'),'y el último avisa en vez de salir')
    b.close()
print('\n%d FALLOS'%mal[0] if mal[0] else '\nTodo bien')

# nada se borra de un toque: cada borrado deja deshacer, y el ciclo entero pide confirmación
with sync_playwright() as p:
    b,g=abre(p); g.goto(B+'#demo'); g.wait_for_timeout(1400)
    g.evaluate("document.querySelector('[data-a=ciclov],[data-a=ciclo]').click()"); g.wait_for_timeout(400)
    if g.query_selector('[data-a=ciclo]') and 'Fechas del ciclo' not in g.inner_text('.sh'):
        g.click('.sh [data-a=ciclo]'); g.wait_for_timeout(400)
    if 'Fechas del ciclo' not in (g.inner_text('.sh') if g.query_selector('.sh') else ''):
        g.evaluate("document.querySelector('#sc').click()"); g.evaluate("document.querySelector('[data-a=ciclo]')?.click()"); g.wait_for_timeout(400)
    t=g.inner_text('.sh'); ok('Fechas del ciclo' in t,'se llega a las fechas del ciclo')
    n=g.locator('.sh [data-a=fuera]').count(); ok(n>0,'hay fechas apuntadas: %d'%n)
    g.click('.sh [data-a=fuera]'); g.wait_for_timeout(400)
    ok(g.locator('.sh [data-a=fuera]').count()==n-1,'quitar una fecha la quita')
    ok('Deshacer' in g.inner_text('#to'),'y deja deshacerlo')
    g.click('#to button'); g.wait_for_timeout(400); ok(g.locator('.sh [data-a=fuera]').count()==n,'deshacer la devuelve')
    g.click('.sh [data-a=apagac]'); g.wait_for_timeout(400)
    ok('¿Borrar todo el ciclo?' in g.inner_text('.sh'),'borrar el ciclo entero pide confirmación')
    ok('fechas' in g.inner_text('.sh'),'y dice cuánto se pierde')
    g.click('.sh [data-a=ciclo]'); g.wait_for_timeout(400); ok(g.locator('.sh [data-a=fuera]').count()==n,'decir que no deja todo como estaba')
    g.click('.sh [data-a=apagac]'); g.wait_for_timeout(300); g.click('.sh [data-a=apagac2]'); g.wait_for_timeout(500)
    ok('Ciclo borrado' in g.inner_text('#to'),'confirmando sí se borra')
    g.click('#to button'); g.wait_for_timeout(500)
    g.evaluate("document.querySelector('[data-a=ciclov],[data-a=ciclo]').click()"); g.wait_for_timeout(400)
    ok('Día' in g.inner_text('body') or 'ciclo' in g.inner_text('body').lower(),'y deshacer lo recupera entero')
    # el laboratorio
    g.evaluate("document.querySelector('#sc').click()"); g.evaluate("document.querySelector('#nav [data-k=lab]').click()"); g.wait_for_timeout(500)
    if g.locator('[data-a=labx]').count():
        m=g.locator('[data-a=labx]').count(); g.click('[data-a=labx] >> nth=0'); g.wait_for_timeout(300)
        ok('Borrar' in g.inner_text('.sh'),'borrar un experimento pregunta antes')
        g.click('.sh [data-a=labxx]'); g.wait_for_timeout(500)
        ok('Deshacer' in g.inner_text('#to'),'y también se puede deshacer')
        g.click('#to button'); g.wait_for_timeout(500); ok(g.locator('[data-a=labx]').count()==m,'el experimento vuelve')
    # el ciclo, siempre a la vista
    g.evaluate("document.querySelector('#nav [data-k=hoy]').click()"); g.wait_for_timeout(500)
    ok('Tu ciclo' in g.inner_text('body') or 'Día ' in g.inner_text('body'),'el ciclo está en el inicio sin tener que activarlo')
    g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(600)
    ok(g.locator('[data-a=ciclo],[data-a=ciclov]').count()>0,'y también es una categoría en Cuerpo')
    b.close()
print('\n%d FALLOS'%mal[0] if mal[0] else '\nTodo bien')

# sin anillo: nada se queda buscando para siempre
with sync_playwright() as p:
    b,g=abre(p); g.add_init_script("localStorage['plata-estrenada']='1';localStorage['plata-regalo']='1'"); g.goto(B+'#real'); g.wait_for_timeout(1200)
    g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(500)
    for a,q in [('vivo','En directo'),('escaner','Escáner'),('sesion','Sesión'),('prueba','Prueba de levantarse')]:
        if not g.locator('[data-a=%s]'%a).count():
            g.evaluate("document.querySelector('[data-a=metrica][data-k=salto]')?.click()"); g.wait_for_timeout(300)
        if not g.locator('[data-a=%s]'%a).count(): continue
        g.evaluate("(s)=>document.querySelector(s).click()", '[data-a=%s]'%a); g.wait_for_timeout(600)
        t=g.inner_text('.sh') if g.query_selector('.sh') else ''
        ok('Todavía no hay anillo' in t, f'{q} sin anillo: lo dice en vez de quedarse buscando')
        ok('Buscar el anillo' in t, f'{q} sin anillo: ofrece buscarlo')
        g.evaluate("document.querySelector('#sc').click()"); g.wait_for_timeout(250)
    b.close()
    # con anillo de mentira que no contesta: avisa a los 20 s
    b,g=abre(p); g.add_init_script("localStorage['plata-estrenada']='1';localStorage['plata-regalo']='1';localStorage['plata-anillo']='\"RingConn Gen2 Air-03AD\"'"); g.goto(B+'#real'); g.wait_for_timeout(1200)
    g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(400)
    g.evaluate("document.querySelector('[data-a=vivo]').click()"); g.wait_for_timeout(1500)
    ok(bool(g.query_selector('#vm')),'con anillo emparejado sí abre el directo')
    g.evaluate("window.__v=document.querySelector('#vm')"); g.wait_for_timeout(21000)
    t=g.inner_text('#vm') if g.query_selector('#vm') else ''
    ok('No me llega el pulso' in t, 'y a los 20 segundos sin pulso lo explica: «%s»'%t[:60])
    b.close()
print('\n%d FALLOS'%mal[0] if mal[0] else '\nTodo bien')
