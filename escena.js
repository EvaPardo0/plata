// Dibujo en WebGL de las tres propuestas: satén, luna y anillo. Las miniaturas del historial salen de los mismos dibujos.
const Escena = (() => {
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const BASE = `precision highp float;uniform vec2 R,M;uniform float T,S,A,B,C;uniform float G[24];
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*no(p);p=p*2.03+7.1;a*=.5;}return v;}
mat2 ro(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}`;
  const FS = {
    // A = sueño profundo (pliegues amplios y lisos), B = despertares (arrugas), C = REM (reflejo rosado)
    saten: `float al(vec2 p){p=ro(.62)*p;p=p*vec2(1.55,.60)*mix(1.2,.95,A)+S*.7;float t=T*.045;
p.x+=.55*sin(1.3*p.y+t+S)+.24*sin(2.9*p.y-t*1.3+1.)+.10*sin(p.y*6.1+p.x*1.3);p.y+=.30*sin(1.1*p.x+t);
float h=.50*sin(p.x*2.6)+.26*sin(p.x*4.7+1.4*sin(p.y*1.7))+.11*sin(p.x*9.1+2.2*sin(p.y*2.3)+1.);h+=B*.035*sin(p.x*19.+p.y*7.+3.*no(p*3.));return h;}
void main(){vec2 p=(gl_FragCoord.xy-.5*R)/min(R.x,R.y)*2.;float e=.008,h=al(p);vec2 g=vec2(al(p+vec2(e,0))-al(p-vec2(e,0)),al(p+vec2(0,e))-al(p-vec2(0,e)))/(2.*e);
vec3 n=normalize(vec3(-g*.40,1.));vec3 l=normalize(vec3(-.62+M.x*.8,.46+M.y*.7,.64)),hv=normalize(l+vec3(0,0,1)),l2=normalize(vec3(.80,-.40,.45)),h2=normalize(l2+vec3(0,0,1));
float d=dot(n,l),s=pow(max(dot(n,hv),0.),34.),s2=pow(max(dot(n,h2),0.),20.);
vec3 c=mix(vec3(.44,.415,.43),vec3(.80,.78,.79),smoothstep(-.35,.80,d));c*=mix(.80,1.,smoothstep(-.70,.10,h));
c+=vec3(1.,.985,.98)*s*.52;c+=mix(vec3(.16,.15,.155),vec3(.22,.145,.15),C)*s2;c+=vec3(.026)*(no(vec2(dot(p,vec2(.58,.81))*150.,dot(p,vec2(-.81,.58))*6.))-.5);gl_FragColor=vec4(min(c,1.),1.);}`,
    // A = parte iluminada
    luna: `void main(){vec2 q=gl_FragCoord.xy/R;vec2 p=(gl_FragCoord.xy-vec2(.5*R.x,R.y-B))/C;float r=length(p);
vec3 c=mix(vec3(.07,.055,.059),vec3(.16,.10,.11),fb(q*2.2+S)*.8*smoothstep(0.,.8,q.y));
vec2 g=gl_FragCoord.xy/R.x*34.,i=floor(g);float k=h1(i+S);vec2 o=fract(g)-.5-(vec2(h1(i+3.),h1(i+9.))-.5)*.7;
c+=step(.86,k)*smoothstep(.055,.0,length(o))*(.5+.5*sin(T*1.3+k*60.))*vec3(1.,.95,.93);
float al=acos(clamp(2.*A-1.,-1.,1.));vec3 l=normalize(vec3(sin(al)+M.x*.25,.16+M.y*.2,cos(al)));
c+=vec3(.52,.46,.47)*exp(-max(r-1.,0.)*3.6)*.42*(.35+A)*step(1.,r);
if(r<1.){vec3 n=vec3(p,sqrt(1.-r*r));vec2 u=n.xy*(1.+.25*(1.-n.z))*1.35+vec2(.7,.2);float m=fb(u*1.45+4.),f=fb(u*7.+2.);vec2 bp=vec2(0.);float rim=0.;
for(int j=0;j<3;j++){float z=2.6+float(j)*2.9;vec2 gq=u*z,gi=floor(gq);for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 k=gi+vec2(a,b);vec2 ce=k+.5+(vec2(h1(k+z),h1(k+z+5.))-.5)*.7;vec2 w=gq-ce;float q=length(w)/(.16+.24*h1(k+z+11.));float on=step(.66,h1(k+z+21.));
bp+=on*w/max(length(w),.01)*(smoothstep(.45,.95,q)-smoothstep(.95,1.35,q)*1.4)*step(q,1.4)*(.34-.07*float(j));rim+=on*exp(-pow((q-1.)*4.,2.))*.022*(1.-.3*float(j));}}
vec3 b=normalize(n+vec3(-bp*.38,0.)+.10*vec3(f-.5,no(u*15.)-.5,0.));float d=max(dot(b,l),0.);
vec3 s=mix(vec3(.45,.42,.43),vec3(.80,.78,.775),smoothstep(.34,.62,m));s*=.86+.24*f;s+=rim;
c=mix(vec3(.095,.077,.081),s*(.30+.86*d),smoothstep(.0,.32,d));c+=pow(1.-n.z,3.)*.07;}
gl_FragColor=vec4(pow(c,vec3(.93)),1.);}`,
    // G = las 24 piedras de la noche (0 despierta, 1 profundo)
    joya: `float bx(vec2 q,vec2 b,float r){vec2 d=abs(q)-b;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
mat3 K;float mp(vec3 p){p=K*p;vec2 q=vec2(length(p.xy)-1.,p.z);return bx(q,vec2(.045,.20),.045);}
vec3 en(vec3 d){float a=atan(d.x,d.z);vec3 c=mix(vec3(.10,.05,.06),vec3(.62,.58,.60),smoothstep(-.5,.9,d.y));
c+=vec3(1.05,1.02,1.01)*smoothstep(.30,.42,d.y)*(1.-smoothstep(.74,.86,d.y))*smoothstep(-.35,.15,sin(a*2.+.7));
c+=vec3(.95)*smoothstep(.93,.985,sin(a*1.+1.9))*smoothstep(-.6,.1,d.y);c-=.30*smoothstep(.0,.10,d.y)*(1.-smoothstep(.12,.24,d.y));c+=vec3(.17,.05,.08)*smoothstep(-.1,-.8,d.y);return max(c,0.03);}
void main(){vec2 p=(gl_FragCoord.xy-vec2(.5*R.x,R.y-B))/C;
float vx=fb(gl_FragCoord.xy/R.x*vec2(5.,3.)+3.);vec3 bg=mix(vec3(.15,.030,.058),vec3(.40,.095,.155),smoothstep(1.7,.0,length(p-vec2(-.15,.35)))*(.65+.5*vx));bg*=.95+.1*h1(gl_FragCoord.xy);
bg*=1.-.72*exp(-pow(length((p-vec2(.03,-.74))*vec2(1.,5.)),2.)*2.6);
float ay=.90+M.x*1.2+.10*sin(T*.45),ax=-.46+M.y*.5;mat3 X=mat3(1,0,0,0,cos(ax),-sin(ax),0,sin(ax),cos(ax)),Y=mat3(cos(ay),0,sin(ay),0,1,0,-sin(ay),0,cos(ay));K=X*Y;
vec3 o=vec3(0,0,5.4),d=normalize(vec3(p*.37,-1.));float t=3.6;bool ok=false;for(int i=0;i<70;i++){float s=mp(o+d*t);if(s<.0012){ok=true;break;}t+=s*.92;if(t>7.4)break;}
vec3 c=bg;if(ok){vec3 q=o+d*t;vec2 e=vec2(.0015,0);vec3 n=normalize(vec3(mp(q+e.xyy)-mp(q-e.xyy),mp(q+e.yxy)-mp(q-e.yxy),mp(q+e.yyx)-mp(q-e.yyx)));
vec3 lp=K*q;float rr=length(lp.xy);vec3 r=reflect(d,n);c=en(r)*vec3(.97,.955,.965);c*=rr<1.?.62:1.;
if(rr>1.05&&abs(lp.z)<.17){float an=atan(lp.y,lp.x)/6.28318+.5;float id=floor(an*24.);vec2 u=vec2((fract(an*24.)-.5)*.285,lp.z);float L=length(u);float v=0.;
for(int i=0;i<24;i++)if(abs(float(i)-id)<.5)v=G[i];
c*=.80;c*=1.-.55*smoothstep(.150,.128,L)*smoothstep(.10,.126,L);
if(L<.126){float f=atan(u.y,u.x),fa=(floor(f/6.28318*8.)+.5)/8.*6.28318;float tb=step(L,.060);vec3 tg=normalize(vec3(-lp.y,lp.x,0.)),up=vec3(0,0,1);
vec3 ln=normalize(vec3(lp.xy/rr,0.)+(tg*cos(fa)+up*sin(fa))*(1.-tb)*.62);vec3 wn=ln*K;vec3 g=en(reflect(d,wn))*1.05;g=mix(g,en(reflect(d,normalize(wn+.8*(h1(vec2(fa,id))-.5)))),.45);
float tw=pow(.5+.5*sin(T*1.7+id*2.4+fa*3.),14.);vec3 gm=g*(mix(vec3(.78,.42,.50),vec3(1.30,1.28,1.31),v)+v*.10)+vec3(.16)*v+tw*v*.7;gm=mix(vec3(.10,.07,.08)+g*.12,gm,smoothstep(.02,.3,v));c=gm*(.45+.75*v+.15);}}
c+=pow(1.-abs(dot(n,d)),4.)*.18;}
gl_FragColor=vec4(pow(min(c,1.),vec3(.9)),1.);}`,
    // Una piedra vista desde arriba, para el historial. A = brillo, B = tamaño
    piedra: `void main(){vec2 p=(gl_FragCoord.xy/R-.5)*2.;p/=mix(.62,.97,B);float r=length(p),a=atan(p.y,p.x)+S;vec3 c=vec3(0.);float al=smoothstep(1.,.97,r);
float s=6.28318/16.,k=floor(a/s),f=abs(fract(a/s)-.5)*2.;float z=r<.42?0.:r<.70+.10*f?1.:2.;float v=h1(vec2(k*1.7+z*5.3,S+z));vec2 l=normalize(vec2(-.6,.8));
float d=dot(vec2(cos(a-S),sin(a-S)),l)*.5+.5;c=vec3(.52+.38*d+(v-.5)*.62);if(z<.5)c=vec3(.80+.18*p.y)+.10*step(.5,h1(vec2(floor(a/s*.5),S)))*r*2.;
c*=mix(vec3(.72,.44,.51),vec3(1.05,1.03,1.05),A);c+=.4*pow(max(0.,1.-length(p-vec2(-.34,.44))*2.6),2.);gl_FragColor=vec4(min(c,1.)*al,al);}`,
  };
  function motor(cv) {
    let gl = null; try { gl = cv.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true }); } catch (e) { /* sin WebGL */ }
    if (!gl) return null;
    const P = {}, buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const prog = (k) => {
      if (P[k]) return P[k];
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, BASE + FS[k]]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(k, gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); const u = {}; for (const n of ['R', 'M', 'T', 'S', 'A', 'B', 'C', 'G']) u[n] = gl.getUniformLocation(p, n); return (P[k] = { p, u });
    };
    return (k, v) => {
      const { p, u } = prog(k); gl.useProgram(p); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.R, cv.width, cv.height); gl.uniform2f(u.M, v.mx || 0, v.my || 0); for (const n of ['T', 'S', 'A', 'B', 'C']) gl.uniform1f(u[n], v[n] || 0); if (u.G && v.G) gl.uniform1fv(u.G, new Float32Array(v.G)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
  const lleno = (d) => Math.max(.04, (d.meta - .6) / .4);
  const vals = (k, d) => (k === 'saten' ? { S: d.seed, A: d.prof, B: d.desp, C: d.rem } : k === 'luna' ? { S: 2.7, A: lleno(d), B: 243, C: 108 } : k === 'joya' ? { S: 1, B: 260, C: 200, G: d.piedras } : { S: d.seed, A: d.prof, B: lleno(d) });
  let mc, mm; const cache = {};
  function mini(tema, d, px = 120) {
    const k = tema === 'joya' ? 'piedra' : tema === 'anillo' ? 'joya' : tema, id = k + d.id + px + (d.meta || 0).toFixed(2); if (cache[id]) return cache[id];
    if (!mc) { mc = document.createElement('canvas'); mm = motor(mc); }
    if (!mm) return ''; mc.width = mc.height = px; const v = vals(k, d); if (k === 'luna') { v.B = px * .5; v.C = px * .46; } if (k === 'joya') { v.B = px * .5; v.C = px * .72; }
    mm(k, v); return (cache[id] = mc.toDataURL());
  }
  let raf = 0;
  function hero(cv, tema, d) {
    cancelAnimationFrame(raf); if (!cv) return; const dib = motor(cv); if (!dib) { cv.remove(); return; }
    const caja = cv.parentElement, dpr = Math.min(devicePixelRatio || 1, tema === 'joya' ? 1.6 : 1.5), quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
    let mx = 0, my = 0, tx = 0, ty = 0, ult = 0, t0 = performance.now();
    const mide = () => { cv.width = Math.round(caja.clientWidth * dpr); cv.height = Math.round(caja.clientHeight * dpr); };
    mide(); const v = vals(tema, d); if (tema !== 'saten') { v.B *= dpr; v.C *= dpr; }
    caja.onpointermove = (e) => { const r = caja.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5) * 2; ty = -((e.clientY - r.top) / r.height - .5) * 2; if (quieto) { mx = tx; my = ty; dib(tema, { ...v, mx, my, T: 0 }); } };
    caja.onpointerleave = () => { tx = ty = 0; };
    const paso = (t) => { if (!cv.isConnected) return; raf = requestAnimationFrame(paso); if (t - ult < 32 || document.hidden || caja.getBoundingClientRect().bottom < 0) return; ult = t; if (Math.abs(cv.width - caja.clientWidth * dpr) > 2) mide(); mx += (tx - mx) * .08; my += (ty - my) * .08; dib(tema, { ...v, mx, my, T: (t - t0) / 1000 }); };
    dib(tema, { ...v, T: 0 }); if (!quieto) raf = requestAnimationFrame(paso);
  }
  return { hero, mini };
})();
