# Botica y luna: que se abren, que dicen la verdad y que no se salen de la pantalla
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from nav import *
sirve(8217); B='http://127.0.0.1:8217/'
def ok(c,m): print('bien ' if c else 'FALLA',m)
S=lambda g: g.inner_text('.sh')
with sync_playwright() as p:
    b,g=abre(p); g.goto(B+'#demo'); g.wait_for_timeout(1200); cie=lambda: g.evaluate("document.querySelector('.sh')&&document.querySelector('#sc').click()")
    # entrada desde el inicio
    g.evaluate("document.querySelector('#nav [data-k=lab]').click()"); g.wait_for_timeout(400); g.evaluate("document.querySelector('[data-a=v][data-k=botica]').click()"); g.wait_for_timeout(400)
    ok(g.locator('[data-a=bot]').count()>20,'la botica lista las fichas: %d'%g.locator('[data-a=bot]').count())
    g.screenshot(path='/tmp/b1.png',full_page=True)
    # buscador
    g.fill('#bq','cafeina'); g.wait_for_timeout(200); n=g.locator('[data-a=bot]').count(); ok(2<n<9,'buscar «cafeina» deja %d fichas'%n)
    g.fill('#bq','pxpx'); g.wait_for_timeout(200); ok('no tengo nada' in g.inner_text('#blist'),'buscar algo que no está')
    g.fill('#bq',''); g.wait_for_timeout(200)
    # fichas: todas abren y traen fuente
    mal=[]
    for i in g.evaluate("[...document.querySelectorAll('[data-a=bot]')].map(b=>b.dataset.k)"):
        g.click(f'[data-a=bot][data-k={i}]'); t=S(g)
        if 'Fuente:' not in t or 'Cómo actúa' not in t or len(t)<300: mal.append(i)
        cie()
    ok(not mal,'todas las fichas completas; faltan: %s'%mal)
    for i,frase in [('hiperico','anticonceptivos'),('regaliz','sirve para tratar'),('ashwagandha','hígado'),('cafe','400 mg'),('beta','receta'),('progesterona','fisiología')]:
        g.click(f'[data-a=bot][data-k={i}]'); ok(frase in S(g),'%s avisa de «%s»'%(i,frase)); cie()
    # desde una ficha al dato y al laboratorio
    g.click('[data-a=bot][data-k=alcohol]'); g.click('.sh .qp [data-a=metrica]'); ok('Qué es' in S(g),'de la botica al dato del anillo'); cie()
    g.click('[data-a=bot][data-k=cafe]'); g.screenshot(path='/tmp/b2.png',full_page=True)
    g.click('.sh [data-a=idea]'); g.wait_for_timeout(400); ok(g.input_value('#lq')=='Café después de las 16','la ficha prepara el experimento'); cie()
    # cafeína a bordo
    g.evaluate("document.querySelector('#nav [data-k=lab]').click()"); g.wait_for_timeout(500); g.click('[data-a=toma][data-k="Café"]'); g.wait_for_timeout(1600)
    ok('cafeína' in g.inner_text('.pad'),'calcula la cafeína que queda, en Farmacia')
    g.evaluate("document.querySelector('[data-a=v][data-k=botica]').click()"); g.wait_for_timeout(400); ok('cafeína' in g.inner_text('.pad'),'y también en la botica')
    # luna
    g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(400); g.evaluate("document.querySelector('.seg [data-k=noche]').click()"); g.wait_for_timeout(500)
    ok(g.locator('[data-a=luna]').count()>0,'la luna está en la pestaña de la noche')
    g.click('[data-a=luna]'); t=S(g); g.screenshot(path='/tmp/b3.png',full_page=True)
    ok('Cajochen' in t and 'Cordi' in t,'cuenta los dos lados de la evidencia')
    ok('7,5 millones' in t or '7.5 millones' in t,'y lo de la regla')
    ok('noches más' in t or '¿Real?' in t,'o pide más noches o compara')
    # con dos lunas de noches: la tabla y el veredicto
    g.evaluate("document.querySelector('#nav [data-k=hoy]').click()"); g.wait_for_timeout(400)
    g.evaluate("let z = 0; LUNA.influye = () => (z++, { listo: 1, n: 124, lunas: 4, igual: 4, d: z === 1 ? -22 : 0.4, p: z === 1 ? 0.01 : 0.6, v: z === 1 ? 'si' : 'no' }); document.querySelector('[data-a=luna]').click()"); g.wait_for_timeout(400)
    t=S(g); ok('¿Real?' in t and 'Sí' in t,'con dos lunas enseña la tabla'); ok('124 noches y 4 lunas' in t,'dice cuántas noches y lunas'); ok('también hay más luz' in t,'avisa de que la luna puede no ser la causa'); g.locator('.sh').screenshot(path='/tmp/luna2.png'); cie(); g.reload(); g.wait_for_timeout(1200)
    for q in ['¿cómo está la luna?','abre la botica','cuánta cafeína me queda','me he tomado un regaliz']:
        g.evaluate("document.querySelector('#nav [data-k=hoy]').click()"); g.wait_for_timeout(300); g.fill('#q',q); g.press('#q','Enter'); g.wait_for_timeout(900)
        d=g.inner_text('#dice')[:95].replace('\n',' ') if g.query_selector('#dice') else ''
        print('    ',q,'→',d,'|',(S(g)[:45].replace('\n',' ') if g.query_selector('.sh') else (g.inner_text('.tit')[:30] if g.query_selector('.tit') else ''))); cie()
    g.evaluate("document.querySelector('#nav [data-k=hoy]').click()"); g.wait_for_timeout(300); g.evaluate("document.querySelector('#nav [data-k=lab]').click()"); g.wait_for_timeout(300); g.fill('#bq','sueño'); g.press('#bq','Enter'); g.wait_for_timeout(300)
    ok(g.evaluate("document.documentElement.scrollWidth")==390,'nada se sale de ancho'); ok('La botica' in g.inner_text('.tit'),'pulsar intro en el buscador no rompe nada')
    b.close()
    # con la app vacía: ni cafeína inventada ni veredicto lunar sin noches
    b,g=abre(p); g.add_init_script("localStorage['plata-estrenada']='1';localStorage['plata-regalo']='1'"); g.goto(B+'#real'); g.wait_for_timeout(900)
    g.evaluate("document.querySelector('#nav [data-k=lab]').click()"); g.wait_for_timeout(400); ok('Ahora mismo' not in g.inner_text('.pad'),'sin tomas no habla de cafeína')
    g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(400); g.evaluate("document.querySelector('.seg [data-k=noche]').click()"); g.wait_for_timeout(500); g.click('[data-a=luna]'); t=S(g)
    ok('noches más' in t and '¿Real?' not in t,'sin noches no hay veredicto lunar'); g.screenshot(path='/tmp/b4.png',full_page=True); b.close()
