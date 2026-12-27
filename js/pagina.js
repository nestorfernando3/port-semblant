// Port-Semblant: cada escena es un cuadro gris; una línea entre el letrero y alguien deja entrar el color.
(() => {
  const PROPORCION = 2560 / 1330;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const LOCALES = {
    // Puntos en el cuadro (0 a 1), foco horizontal en pantallas anchas y estrechas, y trazo del pigmento.
    1: { signo: [.536, .362], a: [.561, .640], b: [.273, .688], fa: [.573, .616], fb: [.329, .737], ancho: .499, angosto: .388, veta: 0, orilla: 1 },
    2: { signo: [.597, .406], a: [.390, .628], b: [.228, .651], fa: [.418, .651], fb: [.334, .684], ancho: .452, angosto: .429, veta: .15, orilla: 1 },
    3: { signo: [.580, .475], a: [.155, .657], b: [.412, .671], fa: [.142, .660], fb: [.397, .643], ancho: .315, angosto: .381, veta: .8, orilla: .35 },
    4: { signo: [.495, .644], a: [.301, .669], b: [.686, .681], fa: [.325, .669], fb: [.680, .693], ancho: .499, angosto: .499, veta: .9, orilla: .2 },
    5: { signo: [.461, .420], a: [.230, .700], b: [.726, .700], ancho: .474, angosto: .479, veta: .6, orilla: 0, abierta: true },
  };

  const VERTICE = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  const FRAGMENTO = `precision highp float;
    varying vec2 v;
    uniform sampler2D uDe, uA;
    uniform vec2 uEscala, uInicio, uP, uQ;
    uniform float uAvance, uVeta, uOrilla, uSemilla;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float f5(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * r(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
    void main(){
      vec2 uv = uInicio + vec2(v.x, 1. - v.y) * uEscala;
      vec3 de = texture2D(uDe, uv).rgb, a = texture2D(uA, uv).rgb;
      vec2 q = vec2(uv.x * ${PROPORCION.toFixed(4)}, uv.y);
      vec2 pa = q - uP, ba = uQ - uP;
      float d = length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.));
      vec2 grano = mix(vec2(5.5), vec2(2.2, 26.), uVeta);
      float n = f5(q * grano + uSemilla) - .5;
      n += (f5(q * 34. + uSemilla) - .5) * .28;
      float frente = uAvance * 2.35 - .14;
      float b = frente - d - n * (.3 + .28 * uAvance);
      float m = smoothstep(0., .014 + .02 * (1. - uVeta), b);
      vec3 c = mix(de, a, m);
      // Orilla de pigmento: la acuarela se acumula en el borde mojado.
      float borde = smoothstep(.0, .012, b) * (1. - smoothstep(.012, .075, b)) * uOrilla * (1. - smoothstep(.82, 1., uAvance));
      c *= 1. - borde * .34;
      gl_FragColor = vec4(c, 1.);
    }`;

  const cargar = src => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = src; });
  const chico = Math.max(innerWidth, 700) * Math.min(devicePixelRatio, 2) <= 1500;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (n, at = {}, padre) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); padre?.append(e); return e; };
  const escenas = [];

  class Escena {
    constructor(seccion) {
      this.seccion = seccion;
      this.caja = seccion.querySelector('.escena');
      this.n = +this.caja.dataset.mundo;
      this.datos = LOCALES[this.n];
      this.base = this.caja.querySelector('img');
      this.lienzo = this.caja.querySelector('canvas');
      this.svg = this.caja.querySelector('svg');
      this.botones = [...seccion.querySelectorAll('[data-uso]')];
      this.dicho = seccion.querySelector('.dicho');
      this.uso = null; this.avance = 1; this.visible = false; this.fuerza = 0; this.tocada = false; this.t0 = 0;
      this.dibujarHilo();
      this.medir();
      new ResizeObserver(() => { this.medir(); this.pintar(); }).observe(this.caja);
      new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.razon = e.intersectionRatio; if (this.visible) { this.preparar(); latir(); } elegirPieza(); }, { threshold: [0, .15, .35, .55, .75, .95], rootMargin: '10% 0px' }).observe(this.caja);
      this.botones.forEach(b => b.addEventListener('click', () => this.elegir(b.dataset.uso === this.uso ? null : b.dataset.uso)));
      this.escuchar();
    }

    dibujarHilo() {
      this.borde = svg('path', { class: 'borde' }, this.svg);
      this.tinta = svg('path', { class: 'tinta' }, this.svg);
      const aro = (id, r) => {
        const g = svg('g', { class: 'aro' }, this.svg);
        svg('circle', { r: 34 }, g);
        // El círculo nunca se cierra.
        const d = `M${r * .55} ${-r * .83}A${r} ${r} 0 1 0 ${r} ${-r * .1}`;
        svg('path', { d, class: 'borde' }, g); svg('path', { d, class: 'tinta' }, g);
        return g;
      };
      this.aros = { signo: aro('signo', 15) };
      if (!this.datos.abierta) { this.aros.a = aro('a', 12); this.aros.b = aro('b', 12); }
    }

    medir() {
      const { width: w, height: h } = this.caja.getBoundingClientRect();
      this.w = w; this.h = h;
      const p = w / h, foco = innerWidth <= 860 ? this.datos.angosto : this.datos.ancho;
      this.escala = p < PROPORCION ? [p / PROPORCION, 1] : [1, PROPORCION / p];
      const x0 = innerWidth <= 860 ? foco - this.escala[0] / 2 : (1 - this.escala[0]) * foco;
      this.inicio = [Math.min(1 - this.escala[0], Math.max(0, x0)), (1 - this.escala[1]) / 2];
      const libre = 1 - this.escala[0];
      this.caja.style.setProperty('--foco', `${libre > 0 ? this.inicio[0] / libre * 100 : 50}%`);
      for (const k in this.aros) { const [x, y] = this.aPantalla(this.datos[k]); this.aros[k].setAttribute('transform', `translate(${x} ${y})`); }
      const dpr = Math.min(devicePixelRatio || 1, 2);
      this.lienzo.width = Math.min(2560, Math.round(w * dpr)); this.lienzo.height = Math.round(this.lienzo.width * h / w);
      this.linea();
    }
    aPantalla([x, y]) { return [(x - this.inicio[0]) / this.escala[0] * this.w, (y - this.inicio[1]) / this.escala[1] * this.h]; }
    aCuadro([x, y]) { return [this.inicio[0] + x / this.w * this.escala[0], this.inicio[1] + y / this.h * this.escala[1]]; }

    ruta(k) { return `img/m${this.n}-${k}${chico ? '-s' : ''}.webp`; }

    preparar() {
      return this.lista ??= (async () => {
        const gl = this.lienzo.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
        const [gris, a, b] = await Promise.all(['gris', 'a', 'b'].map(k => cargar(this.ruta(k))));
        this.fotos = { gris, a, b };
        if (!gl) return;
        const compilar = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
        const pr = gl.createProgram();
        gl.attachShader(pr, compilar(gl.VERTEX_SHADER, VERTICE)); gl.attachShader(pr, compilar(gl.FRAGMENT_SHADER, FRAGMENTO));
        gl.linkProgram(pr); gl.useProgram(pr);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const p = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
        this.u = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(pr, k) });
        this.tex = {};
        for (const k in this.fotos) {
          const t = this.tex[k] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
          for (const [q, val] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, q, val);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, this.fotos[k]);
        }
        gl.uniform1i(this.u.uDe, 0); gl.uniform1i(this.u.uA, 1);
        gl.uniform1f(this.u.uVeta, this.datos.veta); gl.uniform1f(this.u.uOrilla, this.datos.orilla); gl.uniform1f(this.u.uSemilla, this.n * 3.7);
        this.gl = gl;
        this.lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gl = null; this.lista = null; this.lienzo.style.display = 'none'; this.base.src = this.ruta(this.uso || 'gris'); this.base.removeAttribute('srcset'); });
        this.pintar();
      })().catch(e => { console.warn('Escena sin lienzo', this.n, e); this.lienzo.style.display = 'none'; });
    }

    pintar() {
      const gl = this.gl; if (!gl) return;
      gl.viewport(0, 0, this.lienzo.width, this.lienzo.height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex[this.de || 'gris']);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex[this.uso || 'gris']);
      gl.uniform2f(this.u.uEscala, ...this.escala); gl.uniform2f(this.u.uInicio, ...this.inicio);
      const p = this.datos.signo, q = this.fin || p;
      gl.uniform2f(this.u.uP, p[0] * PROPORCION, p[1]); gl.uniform2f(this.u.uQ, q[0] * PROPORCION, q[1]);
      gl.uniform1f(this.u.uAvance, this.avance >= 1 ? 9 : this.avance);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    async elegir(uso, fin, sola) {
      this.tocada = true;
      await this.preparar();
      this.de = this.uso || 'gris'; this.uso = uso;
      this.fin = uso ? (fin || (this.datos.abierta ? [this.datos[uso][0], this.datos[uso][1] - .16] : this.datos['f' + uso])) : this.fin;
      this.botones.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.uso === uso)));
      this.dicho.textContent = uso && !sola ? this.dicho.dataset[uso] : '';
      if (uso) this.seccion.dataset.uso = uso; else delete this.seccion.dataset.uso;
      this.caja.classList.toggle('hecha', !!uso);
      this.base.alt = this.base.alt.replace(/, en (grises|color)\.$/, uso ? ', en color.' : ', en grises.');
      if (!this.gl) { this.base.removeAttribute('srcset'); this.base.src = this.ruta(uso || 'gris'); }
      this.avance = quieto.matches || !this.gl ? 1 : 0; this.t0 = performance.now();
      this.punta = uso ? this.aPantalla(this.fin) : null;
      this.golpe = performance.now();
      this.pintar(); this.linea(); latir(); abrirSonido();
    }

    escuchar() {
      const pos = e => { const r = this.caja.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const cercano = p => ['a', 'b'].map(k => [k, dist(p, this.aPantalla(this.datos[k]))]).sort((x, y) => x[1] - y[1])[0];
      for (const k in this.aros) this.aros[k].addEventListener('pointerdown', e => {
        e.preventDefault(); this.tocada = true; this.desde = k; this.inicioTrazo = pos(e); this.punta = pos(e);
        this.caja.setPointerCapture(e.pointerId); this.caja.classList.add('trazando'); this.trazando = true; latir();
      });
      this.caja.addEventListener('pointermove', e => {
        if (!this.trazando) return;
        this.punta = pos(e);
        const [k, d] = cercano(this.punta);
        for (const j of ['a', 'b']) this.aros[j]?.classList.toggle('cerca', this.desde === 'signo' && j === k && d < 70);
        this.linea();
      });
      const soltar = e => {
        if (!this.trazando) return;
        this.trazando = false; this.caja.classList.remove('trazando');
        this.aros.a?.classList.remove('cerca'); this.aros.b?.classList.remove('cerca');
        const p = pos(e), corto = dist(p, this.inicioTrazo) < 10;
        if (this.datos.abierta) {
          if (corto) { this.punta = null; this.avisar('Arrastra la línea fuera del letrero y suéltala en el aire, sin tocar a nadie.'); return this.linea(); }
          const [k, d] = cercano(p);
          if (d < this.w * .045) { this.punta = null; this.avisar('Aquí no toques a la persona. Suelta la línea en el aire, cerca pero dejando espacio.'); return this.linea(); }
          return this.elegir(k, this.aCuadro(p));
        }
        if (this.desde !== 'signo') {
          if (corto || dist(p, this.aPantalla(this.datos.signo)) < 80) return this.elegir(this.desde);
        } else {
          const [k, d] = cercano(p);
          if (!corto && d < Math.max(70, this.w * .06)) return this.elegir(k);
          this.avisar(corto ? 'Arrastra la línea desde el letrero hasta una de las personas.' : 'La línea quedó lejos. Llévala hasta una de las personas.');
        }
        this.punta = this.uso ? this.aPantalla(this.fin) : null; this.linea();
      };
      this.caja.addEventListener('pointerup', soltar);
      this.caja.addEventListener('pointercancel', () => { this.trazando = false; this.punta = null; this.caja.classList.remove('trazando'); this.linea(); });
    }
    avisar(t) { this.dicho.textContent = t; }

    linea(t = performance.now()) {
      if (!this.w) return;
      let a = this.aPantalla(this.datos[this.trazando ? this.desde : 'signo']), b = this.punta, sombra = 1;
      if (!this.trazando && this.uso) b = this.aPantalla(this.fin);
      if (!b && !this.tocada && !quieto.matches) {
        // Mientras nadie toca, la línea enseña el gesto: sale del letrero, llega y se recoge.
        const c = (t / 1000 + this.n) % 5.2, k = Math.floor((t / 1000 + this.n) / 5.2) % 2 ? 'a' : 'b';
        const s = c < 1.7 ? 1 - Math.pow(1 - c / 1.7, 3) : c < 2.7 ? 1 : c < 3.3 ? 1 - Math.pow((c - 2.7) / .6, 2) : 0;
        const q = this.aPantalla(this.datos.abierta ? [this.datos[k][0], this.datos[k][1] - .16] : this.datos[k]);
        if (s > .02) b = [a[0] + (q[0] - a[0]) * s, a[1] + (q[1] - a[1]) * s];
      }
      if (!b) { this.borde.setAttribute('d', ''); this.tinta.setAttribute('d', ''); return; }
      const largo = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const eco = this.golpe && !quieto.matches ? Math.exp(-(t - this.golpe) / 420) * Math.sin((t - this.golpe) / 55) : 0;
      const vaiven = quieto.matches ? 0 : Math.sin(t / 900 + this.n) * largo * .012;
      const cae = largo * .13 * (this.trazando ? .7 : 1), nx = -(b[1] - a[1]) / largo, ny = (b[0] - a[0]) / largo;
      const c1 = [a[0] + (b[0] - a[0]) * .3 + nx * (vaiven + eco * 16), a[1] + (b[1] - a[1]) * .3 + cae + ny * (vaiven + eco * 16)];
      const c2 = [a[0] + (b[0] - a[0]) * .72 - nx * (vaiven + eco * 12), a[1] + (b[1] - a[1]) * .72 + cae * 1.1 - ny * (vaiven + eco * 12)];
      const d = `M${a}C${c1} ${c2} ${b}`;
      this.borde.setAttribute('d', d); this.tinta.setAttribute('d', d);
    }

    paso(t) {
      if (this.avance < 1) {
        const x = Math.min(1, (t - this.t0) / 3600);
        this.avance = 1 - Math.pow(1 - x, 1.7); if (x >= 1) this.avance = 1;
        this.pintar();
      }
      this.linea(t);
    }
  }

  let marcha = 0;
  function latir() { if (!marcha) marcha = requestAnimationFrame(cuadro); }
  function cuadro(t) {
    marcha = 0;
    const vivas = escenas.filter(e => e.visible);
    vivas.forEach(e => e.paso(t));
    if (vivas.length && !document.hidden && (!quieto.matches || vivas.some(e => e.avance < 1 || e.trazando))) latir();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) latir(); else if (audio) audio.ctx.suspend(); if (!document.hidden && audio?.activo) audio.ctx.resume(); });

  // Música: velada en el gris, abierta cuando vuelve el color.
  let audio = null;
  const boton = document.querySelector('.sonido');
  boton.addEventListener('click', () => {
    if (!audio) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      audio = { ctx, piezas: {}, activo: false };
    }
    audio.activo = !audio.activo;
    boton.setAttribute('aria-pressed', String(audio.activo));
    boton.querySelector('span').textContent = audio.activo ? 'Callar la ciudad' : 'Oír la ciudad';
    if (audio.activo) { audio.ctx.resume(); elegirPieza(); } else for (const k in audio.piezas) bajar(audio.piezas[k]);
  });
  function pieza(n) {
    if (audio.piezas[n]) return audio.piezas[n];
    const el = new Audio(`audio/m${n}.m4a`); el.loop = true; el.preload = 'auto';
    const filtro = audio.ctx.createBiquadFilter(), g = audio.ctx.createGain();
    filtro.type = 'lowpass'; filtro.frequency.value = 520; g.gain.value = 0;
    audio.ctx.createMediaElementSource(el).connect(filtro).connect(g).connect(audio.ctx.destination);
    return audio.piezas[n] = { el, filtro, g };
  }
  function bajar(p) { p.g.gain.setTargetAtTime(0, audio.ctx.currentTime, .45); clearTimeout(p.fin); p.fin = setTimeout(() => p.el.pause(), 2200); }
  function elegirPieza() {
    if (!audio?.activo) return;
    const e = escenas.filter(x => x.visible).sort((x, y) => (y.razon || 0) - (x.razon || 0))[0];
    if (!e || e.n === audio.n && !pieza(e.n).el.paused) return abrirSonido();
    for (const k in audio.piezas) if (+k !== e.n) bajar(audio.piezas[k]);
    audio.n = e.n; const p = pieza(e.n); clearTimeout(p.fin);
    p.el.play().catch(() => {}); abrirSonido();
  }
  function abrirSonido() {
    if (!audio?.activo || !audio.n) return;
    const p = pieza(audio.n), e = escenas.find(x => x.n === audio.n), t = audio.ctx.currentTime;
    p.filtro.frequency.setTargetAtTime(e.uso ? 17000 : 520, t, e.uso ? 1.1 : .5);
    p.g.gain.setTargetAtTime(e.uso ? .75 : .5, t, .7);
  }

  document.querySelectorAll('.mundo').forEach(s => escenas.push(new Escena(s)));

  // La portada se pinta sola una vez: quien llega ve primero qué pasa cuando alguien une un letrero.
  const portada = escenas[0];
  portada.preparar().then(() => setTimeout(() => { if (!portada.tocada) portada.elegir('a', null, true); }, quieto.matches ? 0 : 1100));
})();
