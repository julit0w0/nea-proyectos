/* El Aljibe · comportamiento común de las tres landings */
import { crearConsulta, quieto } from './comun.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
$$('[data-consulta]').forEach(crearConsulta);

// la barra fija aparece cuando la portada queda atrás
const barra = $('[data-barra]');
if (barra) barra.inert = true;
if (barra) new IntersectionObserver(([e]) => {
  barra.classList.toggle('visible', !e.isIntersecting);
  barra.inert = e.isIntersecting;
}, { rootMargin: '-80px 0px 0px' }).observe($('.hero'));

// en la D la barra está siempre: transparente sobre la foto y blanca al bajar
const cabecera = $('[data-cabecera]');
if (cabecera) new IntersectionObserver(([e]) => cabecera.classList.toggle('baja', !e.isIntersecting),
  { rootMargin: '-100px 0px 0px' }).observe($('.hero .texto'));

// entrada suave de los textos
if (!quieto) {
  document.documentElement.classList.add('anima');
  const ver = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('visto');
    ver.unobserve(e.target);
  }), { rootMargin: '0px 0px -8%' });
  $$('[data-ver]').forEach(n => ver.observe(n));
}

// carrusel: se desliza con el dedo, con las flechas o arrastrando
const carrusel = $('[data-carrusel]');
if (carrusel) {
  const flechas = $$('[data-mover]');
  const paso = () => carrusel.children[1].offsetLeft - carrusel.children[0].offsetLeft;
  const alDia = () => {
    flechas[0].disabled = carrusel.scrollLeft < 8;
    flechas[1].disabled = carrusel.scrollLeft > carrusel.scrollWidth - carrusel.clientWidth - 8;
  };
  flechas.forEach(b => b.addEventListener('click', () =>
    carrusel.scrollBy({ left: paso() * Number(b.dataset.mover), behavior: quieto ? 'auto' : 'smooth' })));
  carrusel.addEventListener('scroll', alDia, { passive: true });
  addEventListener('resize', alDia);
  let desde = null;
  const soltar = () => { desde = null; carrusel.classList.remove('arrastra'); };
  carrusel.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    desde = { x: e.clientX, s: carrusel.scrollLeft };
    carrusel.classList.add('arrastra');
  });
  addEventListener('pointermove', e => { if (desde) carrusel.scrollLeft = desde.s - (e.clientX - desde.x); });
  addEventListener('pointerup', soltar);
  addEventListener('pointercancel', soltar);
  carrusel.addEventListener('dragstart', e => e.preventDefault());
  alDia();
}

// índice de fotos de la portada C
const fotos = $('[data-fotos]'), indice = $('[data-indice]');
if (indice) [...indice.children].forEach((b, i) => b.addEventListener('click', () => {
  [...fotos.children].forEach((f, j) => f.classList.toggle('ver', i === j));
  [...indice.children].forEach((o, j) => o.setAttribute('aria-pressed', i === j));
}));

// menú de la portada A
const menu = $('[data-dialogo]'), boton = $('[data-menu]');
if (menu) {
  boton.addEventListener('click', () => { menu.showModal(); boton.setAttribute('aria-expanded', true); });
  menu.addEventListener('click', e => { if (e.target === menu || e.target.closest('a,[data-cerrar]')) menu.close(); });
  menu.addEventListener('close', () => boton.setAttribute('aria-expanded', false));
}

// fondo que va cambiando: solo mientras se ve; se puede elegir una foto o pausar
const TURNO = 6000;
$$('[data-fondos]').forEach(caja => {
  const capas = [...caja.querySelectorAll('.foto')], nombres = [...caja.querySelectorAll('.pasa [aria-pressed]')], pausa = caja.querySelector('.pausa');
  let actual = 0, reloj = null, pausada = quieto, aLaVista = false;
  caja.style.setProperty('--turno', `${TURNO}ms`);
  const mostrar = i => {
    actual = i;
    capas.forEach((f, j) => f.classList.toggle('ver', i === j));
    nombres.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  };
  const seguir = () => {
    clearInterval(reloj);
    const corre = aLaVista && !pausada;
    caja.classList.toggle('corre', corre);
    caja.classList.toggle('quieta', pausada);
    pausa.setAttribute('aria-label', pausada ? 'Reanudar las fotos' : 'Pausar las fotos');
    if (corre) reloj = setInterval(() => mostrar((actual + 1) % capas.length), TURNO);
  };
  nombres.forEach((b, i) => b.addEventListener('click', () => { mostrar(i); seguir(); }));
  pausa.addEventListener('click', () => { pausada = !pausada; seguir(); });
  new IntersectionObserver(([e]) => { aLaVista = e.isIntersecting; seguir(); }, { threshold: .25 }).observe(caja);
});

// fotos: se acomodan al entrar en pantalla; en táctil se agranda la que queda en el centro
if (!quieto && cabecera) {
  const entra = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('visto');
    entra.unobserve(e.target);
  }), { threshold: .15 });
  $$('.marco-foto').forEach(n => entra.observe(n));
  if (matchMedia('(hover:none)').matches) {
    const centro = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('centro', e.isIntersecting)),
      { rootMargin: '-38% 0px -38%' });
    $$('.fila .marco-foto,.gota').forEach(n => centro.observe(n));
  }
}

// la barra marca la sección que se está mirando
if (cabecera) {
  const enlaces = [...cabecera.querySelectorAll('nav a')];
  const marcas = enlaces.map(a => $(a.hash));
  const marcar = () => {
    const i = marcas.findLastIndex(s => s.getBoundingClientRect().top < innerHeight * .4);
    enlaces.forEach((a, j) => i === j ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', marcar, { passive: true });
  marcar();
}

// solo para comparar en la demo: la G acepta ?fondo=blanco o ?fondo=carmin
const fondoG = new URLSearchParams(location.search).get('fondo');
if (['blanco', 'carmin'].includes(fondoG) && document.body.classList.contains('g')) document.body.classList.add(fondoG);
