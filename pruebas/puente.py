# Los dos anillos por el camino del Pixel: la app de Android con su puente de Bluetooth
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from nav import *
sirve(8212); U='http://127.0.0.1:8212/#real'; R='/home/claude/plata/pruebas/'; P=open(R+'puente.js').read()
ST="localStorage['plata-estrenada']='1';localStorage['plata-regalo']='1';localStorage['plata-desde']??='\"2020-01-01\"';localStorage['plata-pregunte']=JSON.stringify(new Date().toLocaleDateString('sv'));"
def ok(c,m): print('bien ' if c else 'FALLA',m)
def cierra(g): g.evaluate("document.querySelector('.sh')&&document.querySelector('#sc').click()")
with sync_playwright() as p:
    for nom,js,serv in (('RingConn','anillo-falso.js',"['8327ad99-2d87-4a22-a8ce-6dd7971c0437','0000180a-0000-1000-8000-00805f9b34fb']"),('KSIX','ksix-falso.js',"['6e40fff0-b5a3-f393-e0a9-e50e24dcca9e','de5bf728-d711-4e47-af26-65e3012a5dc7']")):
        b,g=abre(p); g.add_init_script(ST+open(R+js).read()+f";window.__serv={serv};window.__id='F8:79:99:F7:03:AD';"+P); g.goto(U); g.wait_for_timeout(700); ok(g.evaluate("window.NATIVO===true"),nom+': usa el Bluetooth de la app'); g.click('#top [data-a=sinc]'); g.wait_for_selector('.scan.ok',timeout=90000); ok(g.inner_text('#st')=='Al día','lee: '+g.inner_text('#lec').replace('\n',' · ')[:200]); print('    vinculaciones',g.evaluate('__n.vinc')); cierra(g)
        d=g.evaluate("JSON.parse(localStorage['plata-datos'])"); ok(len(d['noches'])>=3 and len(d['pasos'])>=3,f"{len(d['noches'])} noches, {len(d['pasos'])} días de pasos"); ok(g.inner_text('#viv')=='En directo','en directo')
        g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.click('[data-a=vivo]'); g.wait_for_function("/^7\\d$/.test(document.querySelector('#bpm')?.textContent)",timeout=40000); ok(True,'pulso '+g.inner_text('#bpm')); g.click('.sh [data-a=cierra]'); g.wait_for_timeout(700)
        g.click('[data-a=escaner]'); g.wait_for_selector('.scan.ok',timeout=150000); ok(g.inner_text('#st')=='Escáner hecho' and 'Nada' not in g.inner_text('#es3'),'escáner: '+g.inner_text('#es3').replace('\n',' ')); cierra(g)
        s=g.evaluate("__n.scan"); g.evaluate("document.querySelector('.nav [data-k=hoy]').click()"); g.evaluate("__f.disp.gatt.disconnect()"); g.wait_for_timeout(200); g.wait_for_function("document.querySelector('#viv')?.textContent==='En directo'",timeout=60000); ok(g.evaluate("__n.scan")==s,'se corta y vuelve sola, sin buscar'); b.close()
