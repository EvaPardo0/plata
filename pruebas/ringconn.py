# python3 pruebas/ringconn.py — la app entera contra el RingConn de mentira
import sys,json; sys.path.insert(0,__file__.rsplit('/',1)[0])
from nav import *
sirve(8211); U='http://127.0.0.1:8211/#real'; F=open('/home/claude/plata/pruebas/anillo-falso.js').read()
# el anillo falso usa RingConn para comprobar el saludo, que carga después: se resuelve al llamarlo
ST="localStorage['plata-estrenada']='1';localStorage['plata-regalo']='1';localStorage['plata-desde']??='\"2020-01-01\"';localStorage['plata-pregunte']=JSON.stringify(new Date().toLocaleDateString('sv'));"
def ok(c,m): print('bien ' if c else 'FALLA',m)
def cierra(g): g.evaluate("document.querySelector('.sh')&&document.querySelector('#sc').click()")
with sync_playwright() as p:
    b,g=abre(p); g.add_init_script(ST+F); g.goto(U); g.wait_for_timeout(700); g.click('#top [data-a=sinc]'); g.wait_for_selector('.scan.ok',timeout=60000); print('   ',g.inner_text('#lec').replace('\n',' · ')); ok(g.inner_text('#st')=='Al día','conecta, saluda y lee todo'); g.screenshot(path='/tmp/rc1.png')
    f=g.evaluate("({s:__f.saludo,c:__f.confirmadas,choque:__f.choque,log:__f.log.length,n:__f.E.length,q:__f.Q.length,ser:__f.pidio.optionalServices.length,v:__f.vivo})"); ok(f['s'] and not f['choque'],'saludo aceptado y nunca dos envíos a la vez '+json.dumps(f))
    g0=g.evaluate("(()=>{let e=0,q=0;for(const c of RingConn._.cajones()){const x=RingConn._.abreCajon(c.slice(9));e+=x.e.size;q+=x.q.size}return [e,q,JSON.stringify(localStorage).length]})()"); ok(g0[0]==f['n'] and g0[1]==f['q'],f'guardado todo lo confirmado: {g0}')
    d=g.evaluate("JSON.parse(localStorage['plata-datos'])"); ks=sorted(d['noches']); 
    for k in ks: s=d['noches'][k]; t=[sum(x[2] for x in s if x[0]==i) for i in range(4)]; print('    noche',k,s[0][1],s[-1][1]+s[-1][2],'desp/lig/REM/prof',t)
    import datetime; ahora=datetime.datetime.now(); enteras=[k for k in ks if not (k==ahora.strftime('%Y-%m-%d') and ahora.hour<8)]  # la noche de hoy aún no ha acabado si son las 3 de la mañana
    ok(len(enteras)==(3 if ahora.hour>=8 else 2) and all(abs(d['noches'][k][0][1]+15)<20 and abs(d['noches'][k][-1][1]+d['noches'][k][-1][2]-435)<20 for k in enteras),'las noches acabadas van de 23:45 a 7:15 con menos de 20 min de error (%d)'%len(enteras))
    ay=sorted(d['pasos'])[-2]; ok(sum(d['pasos'][ay])==850*sum(1 for x in d['mov'][ay] if x[1]==850)+20*sum(1 for x in d['mov'][ay] if x[1]==20) and sum(d['pasos'][ay])==6300,'pasos de ayer: %d'%sum(d['pasos'][ay])); ok(d['bat']==86 and len(d['resp'])>2 and len(d['vari'])>2 and len(d['temp'])>2 and len(d['oxi'])>2 and len(d['estres'])>2,'batería, respiración, variabilidad, temperatura, oxígeno y estrés')
    cierra(g); g.screenshot(path='/tmp/rc2.png',full_page=True); ok('RingConn' not in g.inner_text('#viv') and g.inner_text('#viv')=='En directo','queda en directo')
    g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.wait_for_timeout(500)
    a=int(g.inner_text('#v2').replace('.','')); g.evaluate("(()=>{const s=(Date.now()/1000)%900;__f.pasosQ=130;__f.di(__f.est(0x10))})()"); g.wait_for_timeout(200); c=int(g.inner_text('#v2').replace('.','')); ok(c>a or g.evaluate("(Date.now()/1000)%900<60"),f'los pasos suben solos: {a} → {c}')
    v=g.evaluate("__f.vivos"); g.wait_for_timeout(27000); ok(g.evaluate("__f.vivos")==v,'en reposo no enciende el sensor por su cuenta (deja grabar al anillo)')
    g.evaluate("document.querySelector('#nav [data-k=cuerpo]').click()"); g.click('[data-a=vivo]'); g.wait_for_function("/^7\\d$/.test(document.querySelector('#bpm')?.textContent)",timeout=30000); ok(True,'pulso en directo '+g.inner_text('#bpm')); g.screenshot(path='/tmp/rc3.png'); g.click('.sh [data-a=cierra]'); g.wait_for_timeout(700); ok(g.evaluate("__f.vivo")==0,'al cerrar, apaga el sensor')
    g.click('[data-a=escaner]'); g.wait_for_selector('.scan.ok',timeout=150000); t=g.inner_text('#es3').replace('\n',' '); ok(g.inner_text('#st')=='Escáner hecho' and '97 %' in t and '··' not in t,'escáner: '+t); ok(g.evaluate("__f.vivo")==0,'y se apaga'); cierra(g)
    g.evaluate("__f.disp.gatt.disconnect()"); g.wait_for_timeout(300); g.wait_for_function("(document.querySelector('.nav [data-k=hoy]').click(),document.querySelector('#viv')?.textContent==='En directo')",timeout=40000); ok(True,'se corta y vuelve sola')
    g.reload(); g.wait_for_timeout(6000); ok('En directo' in g.inner_text('#viv'),'al reabrir se conecta sola'); b.close()
    # se corta a mitad de la descarga: no se pierde nada
    b,g=abre(p); g.add_init_script(ST+F); g.goto(U); g.wait_for_timeout(500); g.evaluate("__f.corta=60"); g.click('#top [data-a=sinc]'); g.wait_for_selector('.scan.ok',timeout=90000); print('    corte:',g.inner_text('#st'),'·',g.inner_text('#lec').replace('\n',' · ')[-120:]); cierra(g); g.click('#top [data-a=sinc]'); g.wait_for_function("document.querySelector('.scan.ok')&&document.querySelector('#st').textContent==='Al día'",timeout=90000); x=g.evaluate("(()=>{let e=0,q=0;for(const c of RingConn._.cajones()){const x=RingConn._.abreCajon(c.slice(9));e+=x.e.size;q+=x.q.size}return [e===__f.E.length,q===__f.Q.length]})()"); ok(all(x),'tras el corte, sigue donde lo dejó y no falta ni un registro'); b.close()
    # el móvil no da permiso
    b,g=abre(p); g.add_init_script(ST+F); g.goto(U); g.wait_for_timeout(500); g.evaluate("__f.sinPermiso=1"); g.click('#top [data-a=sinc]'); g.wait_for_selector('.scan.ok',timeout=60000); ok('acepta' in g.inner_text('.sh'),'sin permiso lo explica: '+g.inner_text('#lec').replace('\n',' · ')); b.close()
    # sin sitio: no confirma lo que no ha podido guardar
    b,g=abre(p); g.add_init_script(ST+F); g.goto(U); g.wait_for_timeout(500); g.evaluate("(()=>{localStorage['t-vinc']=1;const o=Storage.prototype.setItem;try{localStorage.setItem('lleno','x'.repeat(5.1e6))}catch{};for(let n=2e6;n>50;n=n>>1)try{localStorage.setItem('l'+n,'x'.repeat(n))}catch{}})()"); g.click('#top [data-a=sinc]'); g.wait_for_selector('.scan.ok',timeout=60000); ok(g.evaluate("__f.confirmadas")==0 and 'sitio' in g.inner_text('.sh'),'sin sitio no borra nada del anillo: '+g.inner_text('#lec').replace('\n',' · ')); b.close()
    # reloj del anillo puesto por otra app
    b,g=abre(p); g.add_init_script(ST+F.replace('adelanto: 0','adelanto: 14400')); g.goto(U); g.wait_for_timeout(500); g.click('#top [data-a=sinc]'); g.wait_for_selector('.scan.ok',timeout=60000); d=g.evaluate("JSON.parse(localStorage['plata-datos'])"); k=sorted(d['noches'])[-1]; ok(abs(d['noches'][k][0][1]+15)<20,'si otra app le cambió la hora, se corrige: %d'%d['noches'][k][0][1]); b.close()
