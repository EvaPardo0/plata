# Recorre lo nuevo tocando botones de verdad, con datos de ejemplo y con la app vacía
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from nav import *
sirve(8213); B='http://127.0.0.1:8213/'
def ok(c,m): print('bien ' if c else 'FALLA',m)
S=lambda g: g.inner_text('.sh')
with sync_playwright() as p:
    b,g=abre(p); g.goto(B+'#demo'); g.wait_for_timeout(1200); cie=lambda: g.evaluate("document.querySelector('.sh')&&document.querySelector('#sc').click()")
    g.click('[data-a=animo][data-k="2"]'); g.click('.sh [data-k=Nerviosa]'); g.click('[data-a=sentido]'); ok('bajarlos' in S(g),'nerviosa lleva a bajar los nervios'); g.click('[data-a=nerv][data-k="4"]'); ok('llama a Eva' in S(g),'si le supera, llamar a Eva'); g.click('[data-a=resp][data-k="180"]'); ok('Tres minutos' in S(g),'respirar tres minutos'); cie()
    g.click('[data-a=manos]'); g.click('[data-k="mano:2"]'); g.click('[data-k="dedos:med"]'); g.click('[data-k="cuando:noche"]'); g.click('[data-k="mas:fuerza"]'); g.screenshot(path='/tmp/m1.png'); g.click('[data-a=manosya]'); t=S(g); ok('muñeca' in t and 'pide cita' in t,'manos: muñeca y pedir cita si pierde fuerza'); g.screenshot(path='/tmp/m2.png'); cie()
    g.click('[data-a=mareo]'); ok('túmbate' in S(g) and '112' in S(g),'mareo: primero sentarse'); g.click('.sh [data-a=metrica]'); g.click('.sh [data-a=prueba]'); g.click('[data-a=pruebaya]'); g.wait_for_timeout(3000); g.screenshot(path='/tmp/m3.png'); g.wait_for_selector('.sh h2:has-text("latidos al levantarte")',timeout=20000); print('    ',S(g).replace('\n',' ')[:230]); g.screenshot(path='/tmp/m4.png'); cie()
    g.evaluate("document.querySelector('[data-a=ajustes]').click()"); g.click('.sh [data-a=tension]'); g.fill('#ta','65'); g.fill('#tb','105'); g.click('[data-a=tensionya]'); ok('Revisa' in g.inner_text('#to'),'tensión al revés no entra'); g.fill('#ta','8.8'.replace('.','')); g.fill('#tb','55'); g.click('[data-a=tensionya]'); ok('por debajo de lo habitual' in S(g),'88/55'); cie()
    g.evaluate("document.querySelector('#nav [data-k=lab]').click()"); g.wait_for_timeout(200); g.click('[data-a=probar]'); g.fill('#lq','<img src=x onerror=alert(1)>'); g.click('[data-a=probarya]'); cie(); ok(g.evaluate("!document.querySelector('img[src=x]')"),'el nombre no puede colar código'); print('    ',[x.replace('\n',' ')[:90] for x in g.locator('.labo').all_inner_texts()])
    g.click('[data-a=probar]'); g.fill('#lq','Ibuprofeno'); g.click('[data-a=probarya]'); ok('no hay sorteo' in S(g),'medicina: solo apunta'); cie(); g.click('[data-a=toma][data-k="Té"]'); g.screenshot(path='/tmp/lab2.png',full_page=True); b.contexts[0].grant_permissions(['clipboard-read','clipboard-write']); g.click('[data-a=labinf]'); g.wait_for_timeout(200); print(g.evaluate('navigator.clipboard.readText()')[:760])
    for q in ['me mareo','¿qué es la tensión?','estoy nerviosa','qué sabes de mí','se me duermen las manos','qué he hecho hoy','ponme nota']: g.evaluate("document.querySelector('#nav [data-k=hoy]').click()"); g.fill('#q',q); g.press('#q','Enter'); g.wait_for_timeout(250); print('    ',q,'→',g.inner_text('#dice')[:90],'|',(S(g)[:40].replace('\n',' ') if g.query_selector('.sh') else '')); cie()
    b.close()
    # vacía, sin anillo
    b,g=abre(p); g.add_init_script("localStorage['plata-estrenada']='1';localStorage['plata-regalo']='1';localStorage['plata-pregunte']=JSON.stringify(new Date().toLocaleDateString('sv'))"); g.goto(B+'#real'); g.wait_for_timeout(900); g.screenshot(path='/tmp/v0.png',full_page=True); cie=lambda: g.evaluate("document.querySelector('.sh')&&document.querySelector('#sc').click()")
    g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(500)
    for m in ['pulso','repo','vari','estres','salto','resp','temp','oxi','pasos']: g.click(f'.duo [data-a=metrica][data-k={m}]'); ok('Qué es' in S(g),'ficha vacía '+m) if 'Qué es' not in S(g) else None; cie()
    g.evaluate("document.querySelector('.seg [data-k=noche]').click()"); g.wait_for_timeout(600)
    for m in ['dur','prof']:
        if not g.locator(f'.duo [data-a=metrica][data-k={m}]').count(): continue
        g.click(f'.duo [data-a=metrica][data-k={m}]'); ok('Qué es' in S(g),'ficha vacía '+m) if 'Qué es' not in S(g) else None; cie()
    g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(500)
    g.click('[data-a=ciclo]'); g.click('[data-a=enciende]'); cie(); ok('Día 1' in g.inner_text('[data-a=ciclov]'),'regla añadida: '+g.inner_text('[data-a=ciclov]').replace('\n',' ')); g.click('[data-a=ciclov]'); g.click('.sh [data-a=ciclo]'); g.select_option('#ch','1'); ok(g.evaluate("JSON.parse(localStorage['plata-ciclo']).hor")==1,'anticonceptivos guardado'); cie()
    for v in ['cuerpo','lab','cartas']: g.click(f'#nav [data-k={v}]'); g.wait_for_timeout(250)
    g.click('#nav [data-k=hoy]'); g.click('[data-a=animo][data-k="4"]'); g.click('[data-a=sentido]'); g.reload(); g.wait_for_timeout(700); ok(g.evaluate("Object.keys(JSON.parse(localStorage['plata-datos']).animo).length")==1,'lo apuntado sigue al volver'); ok(g.evaluate("document.documentElement.scrollWidth")==390,'nada se sale de ancho')
    g.evaluate("document.querySelector('[data-a=ajustes]').click()"); g.click('.el [data-k=luna]'); g.evaluate("document.querySelector('#sc').click()"); g.wait_for_timeout(500); b.close()
    b,g=abre(p); g.add_init_script("localStorage['plata-p']='\"luna\"'"); g.goto(B+'#demo'); g.wait_for_timeout(1200); g.screenshot(path='/tmp/l1.png'); g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(600); g.click('.duo [data-k=estres]'); g.wait_for_timeout(200); g.screenshot(path='/tmp/l2.png'); b.close()
