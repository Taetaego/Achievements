/* 안개 낀 지구본. 다녀온 길을 따라 안개가 걷힌다.
   바탕: WebGL2 셰이더 한 장(위성 사진, 안개, 별). 위: 2D 캔버스(경로 선, 지금 가는 곳, 전설 업적 자리). */
(function () {
  'use strict';
  var RAD = Math.PI / 180, CAM = 3.4, SIL = 1 / Math.sqrt(CAM * CAM - 1), KM = 6371;

  var VERT = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

  // 안개 무늬를 한 번만 그려 두는 셰이더(지도 펼친 꼴). 구 위 3차원 무늬라 이음새가 없다.
  var NOISE = '#version 300 es\nprecision highp float;uniform vec2 res;out vec4 o;\n' +
    'vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return -1.+2.*fract(sin(p)*43758.5453);}\n' +
    'float gn(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);' +
    'return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),' +
    'mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);}\n' +
    'float fbm(vec3 p,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*gn(p);p=p*2.03+vec3(7.1,3.7,5.3);a*=.5;}return s;}\n' +
    'void main(){vec2 uv=gl_FragCoord.xy/res;float lo=(uv.x-.5)*6.2831853,la=(uv.y-.5)*3.1415927;' +
    'vec3 n=vec3(cos(la)*sin(lo),sin(la),cos(la)*cos(lo));' +
    'vec3 w=vec3(fbm(n*2.1+3.,4),fbm(n*2.1+11.,4),fbm(n*2.1+23.,4));' +
    // 뭉게구름: 무늬를 접어(abs) 둥근 덩어리를 만든다
    'float bl=0.,am=.5;vec3 q=n*4.2+w*.9;for(int i=0;i<5;i++){bl+=am*abs(gn(q))*2.6;q=q*2.05+vec3(5.2,1.3,8.4);am*=.46;}' +
    'float fine=fbm(n*7.+w*1.1,6);float soft=fbm(n*1.5+w*.5+31.,3);float wisp=fbm(n*16.+w*3.2,5);' +
    'o=vec4(clamp(bl*1.05,0.,1.),clamp(fine*1.1+.5,0.,1.),clamp(soft*1.2+.5,0.,1.),clamp(wisp*1.2+.5,0.,1.));}';

  var FRAG = '#version 300 es\nprecision highp float;\n' +
    'uniform vec2 res,ctr;uniform float R,T,ready;uniform mat3 inv;uniform vec3 sun;\n' +
    'uniform sampler2D tEarth,tLand,tMask,tNoise;out vec4 o;\n' +
    'const float PI=3.14159265,D=' + CAM.toFixed(4) + ',S=' + SIL.toFixed(6) + ';\n' +
    'vec2 ll(vec3 n){return vec2(atan(n.x,n.z)/(2.*PI)+.5,asin(clamp(n.y,-1.,1.))/PI+.5);}\n' +
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' +
    'vec3 spin(vec3 n,float a){float c=cos(a),s=sin(a);return vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);}\n' +
    // 구름 덩어리(두 겹이 천천히 어긋나 흐른다)
    'float puffAt(vec3 n){vec4 a=textureLod(tNoise,ll(spin(n,T*.0060)),0.),b=textureLod(tNoise,ll(spin(n,-T*.0042)),0.);return a.r*.46+b.b*.44+b.g*.16;}\n' +
    // 안개 두께: 0이면 활짝 걷힘
    'float fogAt(vec3 n,float puff){vec4 a=textureLod(tNoise,ll(spin(n,T*.0060)),0.);float m=textureLod(tMask,ll(n),0.).r;' +
    'float w=smoothstep(0.,.22,m)*(1.-smoothstep(.70,1.,m));' +
    'float e=m+((a.g-.5)*.75+(a.a-.5)*.42-(puff-.52)*.7)*w;return 1.-smoothstep(.10,.80,e);}\n' +
    'vec3 stars(vec2 f){vec3 c=vec3(0.);for(int k=0;k<2;k++){float g=k==0?46.:92.;vec2 q=f/g,i=floor(q);float h=hash(i+float(k)*17.);' +
    'if(h>.72){vec2 p=vec2(hash(i+3.1),hash(i+7.7))*.8+.1;float d=length(fract(q)-p)*g;float b=(h-.72)/.28;' +
    'float tw=.78+.22*sin(T*(.6+b)+h*40.);c+=mix(vec3(.62,.76,1.),vec3(1.,.93,.82),hash(i+9.))*exp(-d*d*(k==0?.9:1.8))*(.25+.75*b*b)*tw;}}return c;}\n' +
    'void main(){vec2 f=gl_FragCoord.xy;vec2 p=(f-ctr)/R;float r=length(p);\n' +
    'vec3 sky=mix(vec3(.022,.043,.088),vec3(.034,.070,.135),clamp(1.-r*.42,0.,1.));sky+=stars(vec2(f.x,res.y-f.y))*.8;\n' +
    'float halo=exp(-max(r-1.,0.)*13.);float lit=clamp(dot(normalize(vec3(p,.35)),sun)*.5+.62,0.,1.);\n' +
    'vec3 col=sky+vec3(.20,.46,.86)*halo*halo*.50*lit;\n' +
    'float aa=1.5/R;float disc=1.-smoothstep(1.-aa,1.+aa,r);\n' +
    'if(disc>0.){vec2 q=p*min(1.,.9995/max(r,1e-4));vec3 d=normalize(vec3(q*S,-1.));vec3 c=vec3(0.,0.,D);float b=dot(c,d);\n' +
    'float t=-b-sqrt(max(b*b-(D*D-1.),0.));vec3 nv=normalize(c+d*t);vec3 n=inv*nv;vec3 L=inv*sun;\n' +
    // 안개는 땅보다 조금 위에 떠 있다: 보는 방향으로 조금 밀어서 읽는다
    'vec3 vw=inv*normalize(-d);vec3 nf=normalize(n+(vw-n*dot(vw,n))*.022);\n' +
    'float puff=puffAt(nf),fog=fogAt(nf,puff);vec3 nt=normalize(nf+L*.030);float pt=puffAt(nt);' +
    'vec3 ns=normalize(n+L*.034);float shade=fogAt(ns,puffAt(ns));\n' +
    'vec2 uv=ll(n);uv.y=1.-uv.y;\n' +
    'float lod=max(0.,log2(float(textureSize(tEarth,0).x)/(2.*PI*R))-.35);vec3 e=textureLod(tEarth,uv,lod).rgb;\n' +
    'float land=textureLod(tLand,uv,max(0.,lod-1.)).r;float facing=max(dot(nv,vec3(0.,0.,1.)),0.);\n' +
    'float day=clamp(dot(nv,sun)*.78+.42,0.,1.15);\n' +
    // 가 본 땅: 위성 사진 색을 조금 살린다
    'vec3 g=e;float lum=dot(g,vec3(.3,.59,.11));g=mix(vec3(lum),g,1.12);g=mix(g*.92+vec3(.004,.022,.048),g*1.34+.012,land);\n' +
    'vec3 hv=normalize(sun+vec3(0.,0.,1.));float spec=pow(max(dot(nv,hv),0.),38.)*(1.-land)*.26;g=g*day+vec3(.75,.88,1.)*spec;\n' +
    'g=g/(1.+max(vec3(0.),g-.55)*.75);g*=1.-shade*.55;\n' +
    // 안개: 빛 받는 봉우리는 희푸르고 골은 남색
    'float relief=clamp(.44+(puff-pt)*2.3+(puff-.52)*1.25,0.,1.);\n' +
    'vec3 fc=mix(vec3(.070,.112,.200),vec3(.600,.690,.810),relief*relief*(3.-2.*relief)*.80);fc*=.30+.78*day;\n' +
    // 안개 밑으로 대륙이 아주 옅게 비친다
    'fc=mix(fc,fc*1.20+vec3(.010,.018,.028),land*.55);\n' +
    // 옅어지는 가장자리로 햇빛이 새어 든다
    'float al=smoothstep(0.,1.,fog*.96+fog*(1.-fog)*(puff-.4)*1.2);float rim=al*(1.-al)*4.;fc+=vec3(1.,.70,.36)*rim*.16*day;\n' +
    'vec3 s=mix(g,fc,al);\n' +
    // 가장자리 대기
    'float fr=pow(1.-facing,2.6);s+=vec3(.18,.40,.74)*fr*.50*lit;s*=1.-.28*pow(1.-facing,5.);\n' +
    'col=mix(col,s,disc);}\n' +
    // 색 띠를 막는 잔점. 장마다 새로 뿌리면 어두운 하늘이 지글거리니 자리에 붙여 둔다
    'col+=(hash(f)-.5)/255.;o=vec4(mix(sky,col,ready),1.);}';

  function vec(lat, lon) { var a = lat * RAD, b = lon * RAD, c = Math.cos(a); return [c * Math.sin(b), Math.sin(a), c * Math.cos(b)]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function slerp(a, b, t) {
    var w = Math.acos(Math.min(1, Math.max(-1, dot(a, b)))); if (w < 1e-6) return a.slice();
    var s = Math.sin(w), p = Math.sin((1 - t) * w) / s, q = Math.sin(t * w) / s;
    return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
  }
  function toLL(v) { return [Math.asin(Math.max(-1, Math.min(1, v[1]))) / RAD, Math.atan2(v[0], v[2]) / RAD]; }
  function wrap(d) { return ((d + 540) % 360) - 180; }

  /* 셰이더는 맡겨만 두고(build), 다 되면 확인한다(check). 맡기자마자 결과를 물으면 그동안 화면이 굳는다 */
  function build(gl, vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s); });
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return p;
  }
  function check(gl, p) { if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map(function (s) { return gl.getShaderInfoLog(s); }).join(' ')); }

  /* opt: { gl: 캔버스, over: 캔버스, trips, pins, still, place(rect) → {x,y,r}, onPlace(이름, 여행), onTrip(번호), onDone(), onPin(id), onReady(), onFail() } */
  function Globe(opt) {
    var self = this, glc = opt.gl, ov = opt.over, ctx = ov.getContext('2d');
    var gl = glc.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) { opt.onFail && opt.onFail('webgl2'); this.dead = true; return; }
    var W = 0, H = 0, box = { x: 0, y: 0, r: 100 }, goal = box, placed = false, easeT = 0, dprG = 1, dprO = 1, quality = 1;
    var view = { lon: 127, lat: 24, zoom: 1 }, want = { lon: 127, lat: 24, zoom: 1 }, spinV = 0;
    var clock = 0, playing = false, ended = false, visible = true, raf = 0, last = 0, held = 0, frames = 0, spent = 0;
    var mode = -1, time = 0, frozen = false, lost = 0, dabs = [], veil = 0, maskDirty = true, ready = 0, texReady = 0, hover = null, onlyTrip = null;

    // ---- 경로를 시간표로 ----
    var trips = opt.trips.map(function (t, ti) {
      var st = t.stops.map(function (s) { return { name: s[0], v: vec(s[1], s[2]), lat: s[1], lon: s[2] }; }), legs = [], at = 0;
      for (var i = 1; i < st.length; i++) {
        var km = Math.acos(Math.min(1, dot(st[i - 1].v, st[i].v))) * KM, fly = km > 1250;
        var dur = fly ? 0.62 + Math.min(km, 12000) / 12000 * 0.62 : 0.16 + Math.min(km, 1250) / 1250 * 0.34;
        var n = Math.max(2, Math.ceil(km / 160)), pts = [];
        for (var k = 0; k <= n; k++) { var f = k / n, p = slerp(st[i - 1].v, st[i].v, f), h = fly ? 1.004 + Math.sin(Math.PI * f) * Math.min(0.17, km / 52000) : 1.004; pts.push([p[0] * h, p[1] * h, p[2] * h]); }
        legs.push({ a: st[i - 1], b: st[i], t0: at, t1: at + dur, fly: fly, pts: pts, km: km }); at += dur;
      }
      return { id: t.id, name: t.name, when: t.when, stops: st, legs: legs, len: at, i: ti };
    });

    // ---- 안개 걷힌 자리(펼친 지도) ----
    var MW = 1024, MH = 512, mc = document.createElement('canvas'); mc.width = MW; mc.height = MH; var mx = mc.getContext('2d', { willReadFrequently: false });
    var dab = document.createElement('canvas'); dab.width = dab.height = 128; (function () { var d = dab.getContext('2d'), g = d.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.32, 1], [0.46, 0.88], [0.6, 0.64], [0.74, 0.36], [0.88, 0.12], [1, 0]].forEach(function (q) { var c = Math.round(q[1] * 255); g.addColorStop(q[0], 'rgb(' + c + ',' + c + ',' + c + ')'); }); d.fillStyle = g; d.fillRect(0, 0, 128, 128); })();
    function cover(a) { mx.globalCompositeOperation = 'source-over'; mx.fillStyle = 'rgba(0,0,0,' + a + ')'; mx.fillRect(0, 0, MW, MH); mx.globalCompositeOperation = 'lighten'; maskDirty = true; }
    function clearMask() { cover(1); dabs = []; veil = 0; }
    function stamp(lat, lon, deg) {
      var x = (lon + 180) / 360 * MW, y = (90 - lat) / 180 * MH, h = deg / 180 * MH, w = Math.min(MW * 0.5, deg / 360 * MW / Math.max(0.14, Math.cos(lat * RAD)));
      for (var k = -1; k <= 1; k++) if (x + k * MW + w > 0 && x + k * MW - w < MW) mx.drawImage(dab, x + k * MW - w, y - h, w * 2, h * 2);
      maskDirty = true;
    }
    function reveal(lat, lon, deg, now) { if (now) stamp(lat, lon, deg); else dabs.push({ lat: lat, lon: lon, deg: deg, t: 0 }); }
    function revealTrip(t) { t.stops.forEach(function (s) { reveal(s.lat, s.lon, 15, true); }); t.legs.forEach(function (l) { if (!l.fly) for (var f = 0.2; f < 1; f += 0.2) { var q = toLL(slerp(l.a.v, l.b.v, f)); reveal(q[0], q[1], 12, true); } }); }

    // ---- WebGL ----
    var prog = null, U = {}, tex = {}, buf, turn = 0;
    function mk(unit, filter, wrapS) { var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    function setup() {
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      // 확장을 셰이더보다 먼저 켜야 '다 됐나'를 물을 때 화면이 멈추지 않는다(크롬은 링크하는 순간에만 기다리지 않는 질문을 만든다)
      prog = null; var my = ++turn, par = gl.getExtension('KHR_parallel_shader_compile'), np = build(gl, VERT, NOISE), fp = build(gl, VERT, FRAG);
      tex.earth = mk(0, gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([6, 16, 40, 255]));
      tex.land = mk(1, gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      tex.mask = mk(2, gl.LINEAR); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, mc);
      load(opt.earth, 0, my); load(opt.land, 1, my);
      (function soon() {
        if (my !== turn || self.dead || gl.isContextLost()) return;
        if (par && !(gl.getProgramParameter(np, par.COMPLETION_STATUS_KHR) && gl.getProgramParameter(fp, par.COMPLETION_STATUS_KHR))) { setTimeout(soon, 16); return; }
        try { wire(np, fp); } catch (e) { if (window.console) console.warn(e); fail('shader'); return; }
        wake();
      })();
    }
    function wire(np, fp) {
      check(gl, np); check(gl, fp); ['res', 'ctr', 'R', 'T', 'ready', 'inv', 'sun', 'tEarth', 'tLand', 'tMask', 'tNoise'].forEach(function (n) { U[n] = gl.getUniformLocation(fp, n); });
      // 안개 무늬 한 번 그리기
      var nw = opt.small ? 1024 : 2048, nh = nw / 2; tex.noise = mk(3, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, nw, nh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.noise, 0); gl.viewport(0, 0, nw, nh); gl.useProgram(np); gl.uniform2f(gl.getUniformLocation(np, 'res'), nw, nh); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteProgram(np);
      gl.useProgram(fp); gl.uniform1i(U.tEarth, 0); gl.uniform1i(U.tLand, 1); gl.uniform1i(U.tMask, 2); gl.uniform1i(U.tNoise, 3); prog = fp;
    }
    /* 사진은 뒤에서 미리 풀어(createImageBitmap) 올린다. 안 되는 브라우저와 한 파일 판에서는 <img>로 올린다.
       위아래는 셰이더에서 뒤집는다: 미리 푼 사진은 UNPACK_FLIP_Y를 무시하는 브라우저가 있다 */
    function load(src, unit, my) {
      function put(im) { if (my !== turn || gl.isContextLost()) return; try { gl.activeTexture(gl.TEXTURE0 + unit); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); if (++texReady === 2) { opt.onReady && opt.onReady(); wake(); } } catch (e) { fail('texture'); } }
      function plain() { var im = new Image(); im.decoding = 'async'; im.onload = function () { put(im); }; im.onerror = function () { fail('image'); }; im.src = src; }
      if (!window.fetch || !window.createImageBitmap || /^data:/.test(src) || location.protocol === 'file:') { plain(); return; }
      fetch(src).then(function (q) { if (!q.ok) throw new Error(q.status); return q.blob(); }).then(function (f) { return createImageBitmap(f); }).then(function (im) { put(im); im.close(); }, plain);
    }
    function fail(why) { if (self.dead) return; self.dead = true; cancelAnimationFrame(raf); opt.onFail && opt.onFail(why); }

    // ---- 자리 ----
    var rot = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    function setRot() { var a = -view.lon * RAD, b = view.lat * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); rot = [ca, 0, sa, sb * sa, cb, -sb * ca, -cb * sa, sb, cb * ca]; }
    function toView(v) { return [rot[0] * v[0] + rot[1] * v[1] + rot[2] * v[2], rot[3] * v[0] + rot[4] * v[1] + rot[5] * v[2], rot[6] * v[0] + rot[7] * v[1] + rot[8] * v[2]]; }
    function project(v) { var p = toView(v), k = 1 / ((CAM - p[2]) * SIL), x = p[0] * k, y = p[1] * k; return { x: box.x + x * R(), y: box.y - y * R(), on: p[2] > 1 / CAM || x * x + y * y > 1.0, z: p[2] }; }
    function R() { return box.r * view.zoom; }
    /* 그림판은 크기를 넣는 순간 지워진다(같은 값을 넣어도). 전체 화면으로 바뀌는 동안에는 크기가 여러 번 바뀌므로,
       안 바뀌었으면 건드리지 않고 바뀌었으면 그 자리에서 바로 다시 그린다. 다음 장을 기다리면 까만 장이 화면에 나간다 */
    function size(later) {
      var r = ov.getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height;
      dprO = Math.min(window.devicePixelRatio || 1, 2); dprG = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
      var a = Math.round(W * dprO), b = Math.round(H * dprO), c = Math.round(W * dprG), d = Math.round(H * dprG), same = ov.width === a && ov.height === b && glc.width === c && glc.height === d;
      if (!same) { ov.width = a; ov.height = b; glc.width = c; glc.height = d; }
      goal = opt.place(W, H); if (!placed || opt.still || !visible || performance.now() > easeT) { box = { x: goal.x, y: goal.y, r: goal.r }; placed = true; }
      if (!same && later !== true && !lost && !self.dead) paint();
      wake();
    }

    // ---- 재생 ----
    function start(which) { onlyTrip = which == null ? null : which; mode = which == null ? 0 : which; time = 0; ended = false; playing = true; held = 0; if (ready > 0.02 && !opt.still) { dabs = []; veil = 0.45; } else clearMask(); view.zoom < 0.01 && (view.zoom = 1); opt.onTrip && opt.onTrip(mode, onlyTrip); opt.onState && opt.onState(true); wake(); }
    function finish() { ended = true; playing = false; mode = -1; want.zoom = 1; opt.onState && opt.onState(false); opt.onDone && opt.onDone(onlyTrip); }
    function showAll(which) { onlyTrip = which == null ? null : which; clearMask(); trips.forEach(function (t, i) { if (onlyTrip == null || i === onlyTrip) revealTrip(t); }); time = 0; mode = -1; ended = true; playing = false; opt.onState && opt.onState(false); wake(); }
    var headLeg = null, headF = 0, headV = null;
    function step(dt) {
      var t = trips[mode]; if (!t) return; var before = time; time += dt * (onlyTrip != null && t.len < 7 ? Math.max(0.55, t.len / 7) : 1);
      for (var i = 0; i < t.legs.length; i++) { var l = t.legs[i];
        if (before <= l.t0 && time > l.t0) { reveal(l.a.lat, l.a.lon, 15); opt.onPlace && opt.onPlace(l.a.name, t); }
        if (!l.fly && time > l.t0 && before < l.t1) { var f0 = Math.max(0, (before - l.t0) / (l.t1 - l.t0)), f1 = Math.min(1, (time - l.t0) / (l.t1 - l.t0)); for (var m = 1; m <= 4; m++) { var fm = m / 5; if (f0 < fm && f1 >= fm) { var q = toLL(slerp(l.a.v, l.b.v, fm)); reveal(q[0], q[1], 12); } } }
        if (time >= l.t0 && time < l.t1) { headLeg = l; headF = (time - l.t0) / (l.t1 - l.t0); }
      }
      if (time >= t.len) { var e = t.stops[t.stops.length - 1]; reveal(e.lat, e.lon, 15); opt.onPlace && opt.onPlace(e.name, t); headLeg = null;
        if (onlyTrip == null && mode < trips.length - 1) { mode++; time = 0; opt.onTrip && opt.onTrip(mode, onlyTrip); } else finish(); return; }
      if (headLeg) { var ahead = slerp(headLeg.a.v, headLeg.b.v, headF), g = toLL(ahead); headV = ahead; if (!held) { want.lon = g[1]; want.lat = Math.max(-48, Math.min(48, g[0] * 0.82)); } }
    }

    // ---- 그리기 ----
    function line(l, upto, color, width, glow) {
      var n = l.pts.length - 1, end = upto * n, open = false; ctx.beginPath();
      for (var i = 0; i <= Math.ceil(end); i++) { var p = l.pts[Math.min(i, n)]; if (i > end) { var q = l.pts[i - 1], f = end - (i - 1); p = [q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f, q[2] + (p[2] - q[2]) * f]; } var s = project(p); if (!s.on) { open = false; continue; } if (open) ctx.lineTo(s.x, s.y); else { ctx.moveTo(s.x, s.y); open = true; } }
      if (glow) { ctx.strokeStyle = glow; ctx.lineWidth = width * 4; ctx.stroke(); } ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    }
    function overlay() {
      ctx.setTransform(dprO, 0, 0, dprO, 0, 0); ctx.clearRect(0, 0, W, H); if (ready < 0.02) return; ctx.globalAlpha = ready; ctx.lineCap = ctx.lineJoin = 'round';
      trips.forEach(function (t, i) {
        if (onlyTrip != null && i !== onlyTrip) return; var past = mode === -1 ? ended : i < mode; if (!past && i !== mode) return;
        t.legs.forEach(function (l) { if (past) line(l, 1, l.fly ? 'rgba(214,230,255,.26)' : 'rgba(255,214,140,.62)', l.fly ? 1 : 1.5); else if (time > l.t0) line(l, Math.min(1, (time - l.t0) / (l.t1 - l.t0)), l.fly ? 'rgba(255,226,170,.85)' : '#FFC65C', l.fly ? 1.4 : 2.2, 'rgba(255,184,56,.20)'); });
        t.stops.forEach(function (s, k) { if (!past && k > 0 && time < t.legs[k - 1].t1) return; var p = project(s.v); if (!p.on) return; ctx.fillStyle = past ? 'rgba(255,233,190,.85)' : '#FFE3AE'; ctx.beginPath(); ctx.arc(p.x, p.y, past ? 1.5 : 2.2, 0, 7); ctx.fill(); });
      });
      if (playing && headLeg) {
        var n = headLeg.pts.length - 1, fi = headF * n, i0 = Math.floor(fi), a = headLeg.pts[i0], b = headLeg.pts[Math.min(n, i0 + 1)], f = fi - i0, h = project([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
        if (h.on) { var g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 26); g.addColorStop(0, 'rgba(255,220,150,.85)'); g.addColorStop(0.25, 'rgba(255,184,56,.38)'); g.addColorStop(1, 'rgba(255,184,56,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, 26, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(h.x, h.y, 3.6, 0, 7); ctx.fill(); }
      }
      if (ended && opt.pins) {
        var beat = 0.5 + 0.5 * Math.sin(clock * 1.6);
        opt.pins.forEach(function (pin) {
          pin.v = pin.v || vec(pin.lat, pin.lon); var p = project(pin.v); pin.s = p; if (!p.on || p.z < 0.36) { pin.s = null; return; }
          var on = hover === pin, rr = on ? 9 : 6.5; ctx.fillStyle = 'rgba(255,184,56,' + (0.16 + 0.12 * beat) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, rr + 5 + 3 * beat, 0, 7); ctx.fill();
          ctx.fillStyle = '#FFB938'; ctx.strokeStyle = '#1B1404'; ctx.lineWidth = 1.5; star(p.x, p.y, rr); ctx.fill(); ctx.stroke();
          if (on) { ctx.font = '700 15px ' + (opt.face || 'sans-serif'); var w = ctx.measureText(pin.name).width, x = Math.min(W - w - 26, Math.max(8, p.x - w / 2 - 10)), y = p.y - 44; ctx.fillStyle = 'rgba(8,16,32,.94)'; ctx.beginPath(); ctx.roundRect(x, y, w + 20, 30, 8); ctx.fill(); ctx.strokeStyle = 'rgba(255,185,56,.7)'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = '#F2F6FB'; ctx.textBaseline = 'middle'; ctx.fillText(pin.name, x + 10, y + 16); }
        });
      }
      ctx.globalAlpha = 1;
    }
    function star(x, y, r) { ctx.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); }
    function paint() {
      if (!prog) { gl.viewport(0, 0, glc.width, glc.height); gl.clearColor(0.028, 0.056, 0.11, 1); gl.clear(gl.COLOR_BUFFER_BIT); overlay(); return; }   // 셰이더를 만드는 동안은 밤하늘 색. 옛 경로 선도 지운다
      setRot(); gl.viewport(0, 0, glc.width, glc.height); gl.useProgram(prog);
      if (maskDirty) { gl.activeTexture(gl.TEXTURE2); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, mc); maskDirty = false; }
      var k = glc.width / W; gl.uniform2f(U.res, glc.width, glc.height); gl.uniform2f(U.ctr, box.x * k, (H - box.y) * k); gl.uniform1f(U.R, R() * k); gl.uniform1f(U.T, clock); gl.uniform1f(U.ready, ready);
      // GLSL은 열 우선: rot의 전치(=역회전)를 넣으려면 행 우선 배열을 그대로 넣으면 된다
      gl.uniformMatrix3fv(U.inv, false, rot); gl.uniform3f(U.sun, -0.52, 0.50, 0.692); gl.drawArrays(gl.TRIANGLES, 0, 3); overlay();
    }
    // 크게 보기를 켜고 끈 직후(ease를 부른 뒤 1.5초)에만 지구가 새 자리로 미끄러져 간다. 자리를 바로 넣으면 전체 화면으로 바뀌는 동안 뚝뚝 뛴다.
    // 휴대폰을 돌리거나 창 크기를 바꿀 때는 바로 제자리에 놓는다. 안 그러면 지구가 화면 밖에서 날아 들어온다
    function off() { return Math.abs(goal.x - box.x) + Math.abs(goal.y - box.y) + Math.abs(goal.r - box.r); }
    function glide(dt) { if (off() < 0.2) { box.x = goal.x; box.y = goal.y; box.r = goal.r; return; } var k = 1 - Math.exp(-dt * 8); box.x += (goal.x - box.x) * k; box.y += (goal.y - box.y) * k; box.r += (goal.r - box.r) * k; }
    function frame(now) {
      raf = 0; if (self.dead) return;
      // 초당 120장 넘는 휴대폰은 한 장 걸러 그린다: 그래픽 일이 반으로 준다. 손으로 돌리는 동안은 다 그린다(90장 화면은 간격이 11ms라 그대로)
      if (opt.small && !drag && now - last < 9.5) { raf = requestAnimationFrame(frame); return; }
      var dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0.016)); last = now; if (!frozen) clock += dt;
      if (prog && texReady >= 2) ready = Math.min(1, ready + dt * 1.6);
      if (held > 0) { held = Math.max(0, held - dt); }
      if (playing && !frozen && ready > 0.55) step(dt);
      if (veil > 0) { veil -= dt; cover(veil > 0 ? 1 - Math.exp(-dt * 8) : 1); }   // 걷힌 안개가 서서히 다시 덮인다. 새로 걷히는 자리는 아래에서 다시 찍는다
      for (var i = dabs.length - 1; i >= 0; i--) { var d = dabs[i]; d.t += dt / 0.9; var e = 1 - Math.pow(1 - Math.min(1, d.t), 3); stamp(d.lat, d.lon, d.deg * (0.25 + 0.75 * e)); if (d.t >= 1) dabs.splice(i, 1); }
      if (!playing && !held && !opt.still && !drag && !frozen) { want.lon += dt * 3.2; if (ended) want.lat += (12 - want.lat) * dt * 0.5; }
      if (!drag && Math.abs(spinV) > 0.5) { want.lon += spinV * dt; spinV *= Math.exp(-dt * 2.6); }
      var kf = opt.still || drag ? 1 : 1 - Math.exp(-dt * (playing && !held ? 3.4 : 7)); view.lon += wrap(want.lon - view.lon) * kf; view.lat += (want.lat - view.lat) * kf; view.zoom += (want.zoom - view.zoom) * (1 - Math.exp(-dt * 6));
      glide(dt); measure(now); paint();   // 화질을 바꾸면 그림판이 비워지니 재고 나서 그린다
      if (!raf && visible && !((opt.still || frozen) && Math.abs(spinV) < 0.5 && !held && ready >= 1 && !drag && !dabs.length && !off() && !(veil > 0) && Math.abs(want.zoom - view.zoom) < 0.002)) raf = requestAnimationFrame(frame);
    }
    // 느리면 화질을 낮춘다. 낮춰도 빨라지지 않으면 기기가 느린 것이 아니라 초당 장 수가 묶인 것(저전력 모드)이니 되돌린다
    var lastM = 0, tried = null, floor = 27;
    function measure(now) {
      if (lastM) { var g = now - lastM; if (g < 250) { spent += g; frames++; } } lastM = now; if (frames < 50) return;
      var avg = spent / frames; frames = spent = 0; self.fps = 1000 / avg;
      if (tried && avg > tried.avg * 0.9) { quality = tried.quality; floor = avg * 1.3; tried = null; size(true); return; }
      tried = null; if (avg > floor && quality > 0.5) { tried = { avg: avg, quality: quality }; quality = Math.max(0.5, quality * 0.78); size(true); }
    }
    function wake() { if (!raf && !lost && visible && !self.dead && W) { last = performance.now(); lastM = 0; raf = requestAnimationFrame(frame); } }

    // ---- 손 ----
    var drag = null, pts = {}, pinch = 0, moved = 0, tapAt = 0, tapPin = null;
    function xy(e) { var r = ov.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function near(p, rad) { var best = null, bd = rad; if (ended && opt.pins) opt.pins.forEach(function (q) { if (q.s) { var d = Math.hypot(q.s.x - p.x, q.s.y - p.y); if (d < bd) { bd = d; best = q; } } }); return best; }
    ov.addEventListener('pointerdown', function (e) { tapPin = null; if (e.pointerType === 'mouse' && e.button !== 0) return; var p = xy(e); if (Math.hypot(p.x - box.x, p.y - box.y) > R() * 1.12) return; pts[e.pointerId] = p; drag = { x: p.x, y: p.y, id: e.pointerId, t: e.timeStamp }; moved = 0; spinV = 0; want.lon = view.lon; want.lat = view.lat; if (e.pointerType === 'mouse') { ov.setPointerCapture(e.pointerId); } wake(); });
    ov.addEventListener('pointermove', function (e) {
      var p = xy(e);
      if (!pts[e.pointerId]) { if (e.pointerType === 'mouse') { var h = near(p, 20); if (h !== hover) { hover = h; wake(); } ov.style.cursor = h ? 'pointer' : Math.hypot(p.x - box.x, p.y - box.y) < R() ? 'grab' : ''; } return; }
      pts[e.pointerId] = p; var ids = Object.keys(pts);
      if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) self.zoom(want.zoom * d / pinch, true); pinch = d; held = 5; return; }
      if (!drag || drag.id !== e.pointerId) return; var dx = p.x - drag.x, dy = p.y - drag.y, k = 57.3 / R(), dt = Math.max(8, e.timeStamp - drag.t) / 1000; moved += Math.abs(dx) + Math.abs(dy);
      want.lon -= dx * k; want.lat = Math.max(-80, Math.min(80, want.lat + dy * k)); spinV = spinV * 0.6 + (-dx * k / dt) * 0.4; drag.x = p.x; drag.y = p.y; drag.t = e.timeStamp; held = 4; ov.style.cursor = 'grabbing'; wake();
    });
    function up(e) { if (!pts[e.pointerId]) return; delete pts[e.pointerId]; pinch = 0; if (drag && drag.id === e.pointerId) { var p = xy(e); if (moved < 8 && e.type === 'pointerup' && !Object.keys(pts).length) { var h = near(p, e.pointerType === 'mouse' ? 20 : 28); if (h) tapPin = h; else if (e.timeStamp - tapAt < 320) { self.zoom(want.zoom > 1.3 ? 1 : 1.9); tapAt = 0; } else tapAt = e.timeStamp; } if (e.timeStamp - drag.t > 90 || opt.still) spinV = 0; spinV = Math.max(-220, Math.min(220, spinV)); drag = null; ov.style.cursor = ''; } var left = Object.keys(pts)[0]; if (left) { drag = { x: pts[left].x, y: pts[left].y, id: +left, t: e.timeStamp }; moved = 99; spinV = 0; } }
    // 지구 위에서 민 손가락은 위아래로도 지구를 돌린다. 여기서 막지 않으면 브라우저가 화면 넘기기로 가져간다. 지구 밖에서 시작한 손가락은 그대로 화면을 넘긴다
    ov.addEventListener('touchmove', function (e) { if (e.cancelable && Object.keys(pts).length) e.preventDefault(); }, { passive: false });
    // 손을 떼는 순간 창을 열면 뒤이어 오는 click이 그 창에 떨어져 닫히거나 영상이 틀어진다. 그래서 click이 온 뒤에 연다
    ov.addEventListener('click', function () { var h = tapPin; tapPin = null; if (h && opt.onPin) opt.onPin(h.id); });
    ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up); ov.addEventListener('pointerleave', function () { if (hover) { hover = null; wake(); } });
    ov.addEventListener('keydown', function (e) { var k = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key]; if (!k) return; e.preventDefault(); want.lon += k[0]; want.lat = Math.max(-80, Math.min(80, want.lat + k[1])); held = 4; wake(); });

    // ---- 밖에서 부르는 것 ----
    self.trips = trips;
    self.play = function (i) { start(i); };
    self.toggle = function () { if (ended || mode === -1) { start(onlyTrip); return true; } playing = !playing; opt.onState && opt.onState(playing); wake(); return playing; };
    self.showAll = showAll; self.playing = function () { return playing; }; self.ended = function () { return ended; };
    self.zoom = function (z, soft) { want.zoom = Math.max(0.9, Math.min(4, z)); if (!soft) held = Math.max(held, 0.01); wake(); }; self.zoomBy = function (k) { self.zoom(want.zoom * k); return want.zoom; }; self.zoomAt = function () { return want.zoom; };
    self.look = function (lat, lon) { want.lat = Math.max(-60, Math.min(60, lat)); want.lon = lon; held = 6; if (opt.still) { view.lat = want.lat; view.lon = want.lon; } wake(); };
    self.show = function (on) { visible = on; if (on) wake(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } };
    self.freeze = function (on) { frozen = on; if (on) spinV = 0; wake(); };
    self.ease = function () { easeT = performance.now() + 1500; }; self.resize = size; self.setLoop = function () {}; self.info = function () { return { view: view, box: box, ready: ready, mode: mode, time: time, ended: ended, playing: playing, quality: quality, fps: self.fps }; };
    // 그래픽이 끊기면 4초 기다렸다가 정지 그림으로 바꾼다. 다른 탭에 가 있는 동안은 세지 않는다
    function giveUp() { if (!lost || self.dead) return; if (document.hidden) { lost = setTimeout(giveUp, 4000); return; } fail('lost'); }
    glc.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; clearTimeout(lost); lost = setTimeout(giveUp, 4000); }); glc.addEventListener('webglcontextrestored', function () { clearTimeout(lost); lost = 0; if (self.dead) return; texReady = 0; ready = 0; maskDirty = true; try { setup(); if (W) paint(); wake(); } catch (x) { fail('restore'); } });
    clearMask();
    try { setup(); } catch (e) { if (window.console) console.warn(e); fail('shader'); return; }
    size();
  }
  window.Globe = Globe;
})();
