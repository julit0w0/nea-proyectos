/* Mapa de ubicación (D, E, F y G): arrastrar, acercar y tocar un lugar para ver el recorrido a pie desde El Aljibe.
   Lo dibuja mapa.py. Los marcadores conservan su tamaño en pantalla; las calles crecen con el acercamiento.
   En táctil un dedo mueve la página y dos mueven el mapa. */
import { quieto } from './comun.js';

const PASO = 1.5, ANCHO_MIN = 420, CERCA = 2.6; // metros por píxel desde los que aparecen los demás lugares
const numeros = t => t.split(' ').map(Number);
const entre = (n, a, b) => Math.max(a, Math.min(b, n));

const iniciar = caja => {
  const svg = caja.querySelector('svg.mapa-svg'), aviso = caja.querySelector('.mapa-aviso');
  const celular = matchMedia('(max-width:820px)');
  const todo = numeros(svg.dataset.todo), fijos = [...svg.querySelectorAll('[data-en]')].map(g => [g, ...numeros(g.dataset.en)]);
  const sitios = fijos.filter(([g]) => g.classList.contains('sitio'));
  let vb, cuadro = null, reloj = null, movido = false, anchos = new Map();

  // con "slice", lo visible es el encuadre llevado a la proporción de la caja
  const ajustar = ([x, y, w, h]) => {
    const r = caja.clientWidth / Math.max(1, caja.clientHeight), cx = x + w / 2, cy = y + h / 2;
    if (r > w / h) w = h * r; else h = w / r;
    const s = Math.min(1, todo[2] / w, todo[3] / h);
    w *= s; h *= s;
    return [entre(cx - w / 2, todo[0], todo[0] + todo[2] - w), entre(cy - h / 2, todo[1], todo[1] + todo[3] - h), w, h];
  };
  const pintar = v => {
    vb = v;
    if (!caja.clientWidth || !caja.clientHeight) return;
    vb = ajustar(v);
    const k = vb[2] / caja.clientWidth;
    svg.setAttribute('viewBox', vb.map(n => n.toFixed(1)).join(' '));
    fijos.forEach(([g, x, y]) => g.setAttribute('transform', `translate(${x} ${y}) scale(${k.toFixed(3)})`));
    caja.classList.toggle('cerca', k < CERCA);
    // un rótulo que no entra entero en el borde no se muestra: queda el ícono
    sitios.forEach(([g, x]) => {
      const [desde, hasta] = anchos.get(g) ?? [0, 0], p = (x - vb[0]) / k;
      g.classList.toggle('corta', p + desde < 2 || p + hasta > caja.clientWidth - 2);
    });
  };
  const ir = destino => {
    movido = true;
    cancelAnimationFrame(cuadro);
    if (quieto) return pintar(destino);
    const desde = vb, fin = ajustar(destino), t0 = performance.now();
    const paso = t => {
      const a = entre((t - t0) / 320, 0, 1), e = 1 - (1 - a) ** 3;
      pintar(desde.map((n, i) => n + (fin[i] - n) * e));
      if (a < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
  };
  const inicio = () => numeros(celular.matches ? svg.dataset.celular : svg.dataset.compu);
  const zoom = (factor, fx = .5, fy = .5) => {
    const s = entre(vb[2] * factor, ANCHO_MIN, todo[2]) / vb[2];
    return [vb[0] + vb[2] * fx * (1 - s), vb[1] + vb[3] * fy * (1 - s), vb[2] * s, vb[3] * s];
  };

  // los botones acercan hacia El Aljibe (0, 0) mientras esté a la vista
  const hacia = () => [-vb[0] / vb[2], -vb[1] / vb[3]].map(f => (f > 0 && f < 1 ? f : .5));

  const elegir = g => {
    sitios.forEach(([s]) => s.classList.toggle('activo', s === g));
    svg.querySelectorAll('.ruta').forEach(r => r.classList.toggle('activo', r.dataset.ruta === g.dataset.lugar));
  };
  sitios.forEach(([g]) => ['pointerenter', 'focus', 'click'].forEach(e => g.addEventListener(e, () => elegir(g))));
  elegir(sitios[0][0]);
  // la lista de al lado señala el lugar en el mapa
  caja.parentElement.querySelectorAll('[data-ir]').forEach(li => {
    const par = sitios.find(([g]) => g.dataset.lugar === li.dataset.ir);
    if (par) li.addEventListener('pointerenter', () => elegir(par[0]));
  });

  const orden = { mas: () => ir(zoom(1 / PASO, ...hacia())), menos: () => ir(zoom(PASO, ...hacia())), centro: () => { ir(inicio()); movido = false; } };
  caja.querySelectorAll('[data-mapa-boton]').forEach(b => b.addEventListener('click', orden[b.dataset.mapaBoton]));

  let arrastre = null;
  caja.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button || e.target.closest('a,button')) return;
    e.preventDefault();
    cancelAnimationFrame(cuadro);
    movido = true;
    arrastre = { x: e.clientX, y: e.clientY, vb };
    caja.classList.add('arrastra');
  });
  addEventListener('pointermove', e => {
    if (!arrastre) return;
    const k = arrastre.vb[2] / caja.clientWidth;
    pintar([arrastre.vb[0] - (e.clientX - arrastre.x) * k, arrastre.vb[1] - (e.clientY - arrastre.y) * k, arrastre.vb[2], arrastre.vb[3]]);
  });
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { arrastre = null; caja.classList.remove('arrastra'); }));

  // la rueda acerca solo con Ctrl, para no robarle el desplazamiento a la página
  const lugarEn = (x, y) => { const r = caja.getBoundingClientRect(); return [(x - r.left) / r.width, (y - r.top) / r.height]; };
  caja.addEventListener('wheel', e => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    pintar(zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, ...lugarEn(e.clientX, e.clientY)));
  }, { passive: false });

  let gesto = null;
  const medir = ([a, b]) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) });
  caja.addEventListener('touchmove', e => {
    if (e.touches.length === 2) {
      e.preventDefault();
      const m = medir(e.touches);
      if (gesto) {
        const k = vb[2] / caja.clientWidth, [x, y, w, h] = zoom(gesto.d / Math.max(1, m.d), ...lugarEn(m.x, m.y));
        pintar([x - (m.x - gesto.x) * k, y - (m.y - gesto.y) * k, w, h]);
      }
      gesto = m;
    } else {
      caja.classList.add('avisa');
      clearTimeout(reloj);
      reloj = setTimeout(() => caja.classList.remove('avisa'), 1400);
    }
  }, { passive: false });
  caja.addEventListener('touchend', () => { gesto = null; });
  if (matchMedia('(hover:none)').matches) aviso.textContent = 'Usá dos dedos para mover el mapa';

  caja.addEventListener('keydown', e => {
    if (e.target !== caja) return;
    const p = vb[2] * .12, mover = (x, y) => () => pintar([vb[0] + x, vb[1] + y, vb[2], vb[3]]);
    const tecla = { ArrowLeft: mover(-p, 0), ArrowRight: mover(p, 0), ArrowUp: mover(0, -p), ArrowDown: mover(0, p), '+': orden.mas, '-': orden.menos, 0: orden.centro }[e.key];
    if (!tecla) return;
    e.preventDefault();
    tecla();
  });
  const medirRotulos = () => {
    anchos = new Map(sitios.map(([g]) => { const r = g.querySelector('.rotulo').getBBox(); return [g, [r.x, r.x + r.width]]; }));
    pintar(vb);
  };
  new ResizeObserver(() => pintar(movido ? vb : inicio())).observe(caja);
  celular.addEventListener('change', () => { pintar(inicio()); medirRotulos(); });
  pintar(inicio());
  document.fonts.ready.then(medirRotulos);
};

document.querySelectorAll('[data-mapa]').forEach(iniciar);
