/* El Aljibe · consulta de disponibilidad: rango de fechas, personas y mensaje de WhatsApp a la vista.
   Uso: <div class="consulta" data-consulta></div> y crearConsulta(nodo). En la propuesta no se envía nada. */
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MAX_PERSONAS = 8;          // su sitio de 2006 y 2013: "para 2 y hasta 8 personas" (a confirmar)
const DIA_MS = 864e5;
export const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;

const sumar = (f, dias) => new Date(f.getFullYear(), f.getMonth(), f.getDate() + dias);
const corta = f => `${f.getDate()} ${MESES[f.getMonth()].slice(0, 3)}`;
const larga = f => `${f.getDate()} de ${MESES[f.getMonth()]}`;
const hoy = () => sumar(new Date(), 0);

/** Próximo viernes a partir de dentro de tres semanas: una estadía de ejemplo siempre futura. */
function estadiaInicial() {
  const base = sumar(hoy(), 21);
  const llegada = sumar(base, (5 - base.getDay() + 7) % 7);
  return { llegada, salida: sumar(llegada, 4), personas: 4 };
}

export function crearConsulta(nodo) {
  let estado = { ...estadiaInicial(), eligiendo: false };
  let cierre = 0;
  let mes = new Date(estado.llegada.getFullYear(), estado.llegada.getMonth(), 1);

  nodo.innerHTML = `
    <button class="campo fechas" type="button" aria-expanded="false" aria-haspopup="dialog"><small>Fechas</small><b></b></button>
    <div class="campo" role="group" aria-label="Personas"><small>Personas</small><b class="pasos">
      <button type="button" aria-label="Una persona menos">−</button><output aria-live="polite"></output><button type="button" aria-label="Una persona más">+</button></b></div>
    <button class="enviar" type="button">Consultar</button>
    <div class="calendario" role="dialog" aria-label="Elegir fechas"></div>`;
  const dialogo = document.createElement('dialog');
  dialogo.className = 'mensaje';
  dialogo.setAttribute('aria-label', 'Tu consulta');
  document.body.append(dialogo);

  const [fechas, calendario, enviar, salidaPersonas] = ['.fechas', '.calendario', '.enviar', 'output'].map(s => nodo.querySelector(s));
  const [menos, mas] = nodo.querySelectorAll('.pasos button');

  const pintarCampos = () => {
    const { llegada, salida, personas } = estado;
    fechas.querySelector('b').textContent = salida ? `${corta(llegada)} al ${corta(salida)}` : `${corta(llegada)} al…`;
    salidaPersonas.textContent = personas;
    menos.disabled = personas <= 1;
    mas.disabled = personas >= MAX_PERSONAS;
  };

  const pintarCalendario = () => {
    const { llegada, salida } = estado;
    const huecos = (mes.getDay() + 6) % 7;
    const total = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
    const celdas = Array.from({ length: total }, (_, i) => {
      const f = sumar(mes, i), t = +f;
      const punta = t === +llegada || t === +salida;
      const clase = punta ? 'punta' : salida && t > +llegada && t < +salida ? 'tramo' : '';
      return `<button type="button" data-f="${t}" class="${clase}" ${t < +hoy() ? 'disabled' : ''} aria-pressed="${punta}" aria-label="${larga(f)}"${i ? '' : ` style="grid-column-start:${huecos + 1}"`}>${i + 1}</button>`;
    }).join('');
    const noches = salida ? Math.round((salida - llegada) / DIA_MS) : 0;
    const primero = +mes <= +new Date(hoy().getFullYear(), hoy().getMonth(), 1);
    calendario.innerHTML = `<header><button type="button" data-mes="-1" aria-label="Mes anterior" ${primero ? 'disabled' : ''}>←</button>
      <span>${MESES[mes.getMonth()]} ${mes.getFullYear()}</span><button type="button" data-mes="1" aria-label="Mes siguiente">→</button></header>
      <div class="dias">${['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'].map(d => `<span>${d}</span>`).join('')}${celdas}</div>
      <p>${salida ? `${noches} ${noches === 1 ? 'noche' : 'noches'}` : 'Elegí el día de salida'}</p>`;
  };

  const abrir = si => {
    calendario.classList.toggle('abierto', si);
    fechas.setAttribute('aria-expanded', si);
    clearTimeout(cierre);
    if (!si) return;
    pintarCalendario();
    calendario.querySelector('.punta, button:not(:disabled)')?.focus({ preventScroll: true });
  };

  fechas.addEventListener('click', () => abrir(!calendario.classList.contains('abierto')));
  menos.addEventListener('click', () => { estado = { ...estado, personas: estado.personas - 1 }; pintarCampos(); });
  mas.addEventListener('click', () => { estado = { ...estado, personas: estado.personas + 1 }; pintarCampos(); });

  calendario.addEventListener('click', e => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mes) {
      mes = new Date(mes.getFullYear(), mes.getMonth() + Number(b.dataset.mes), 1);
      pintarCalendario();
      calendario.querySelector(`[data-mes="${b.dataset.mes}"]:not(:disabled), [data-mes="1"]`)?.focus();
      return;
    }
    clearTimeout(cierre);
    const f = new Date(Number(b.dataset.f));
    const cierra = estado.eligiendo && f > estado.llegada;
    estado = cierra ? { ...estado, salida: f, eligiendo: false } : { ...estado, llegada: f, salida: null, eligiendo: true };
    pintarCampos();
    pintarCalendario();
    calendario.querySelector(`[data-f="${+f}"]`)?.focus();
    if (cierra) cierre = setTimeout(() => { abrir(false); fechas.focus({ preventScroll: true }); }, 420);
  });
  document.addEventListener('click', e => { if (!nodo.contains(e.target)) abrir(false); });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || !calendario.classList.contains('abierto')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    abrir(false);
    fechas.focus({ preventScroll: true });
  });

  const mostrarMensaje = () => {
    abrir(false);
    const { llegada, personas } = estado;
    const salida = estado.salida || sumar(llegada, 1);
    const quienes = personas === 1 ? 'una persona' : `${personas} personas`;
    dialogo.innerHTML = `<div><h2>Tu consulta, lista para enviar</h2>
      <blockquote>Hola! Quería consultar por una cabaña del ${larga(llegada)} al ${larga(salida)}, para ${quienes}.</blockquote>
      <p>En el sitio terminado, este botón abre WhatsApp con el mensaje escrito al 3786-617559.</p>
      <button class="cerrar" type="button">Volver</button></div>`;
    dialogo.querySelector('.cerrar').addEventListener('click', () => dialogo.close());
    dialogo.showModal();
  };
  enviar.addEventListener('click', mostrarMensaje);
  dialogo.addEventListener('click', e => { if (e.target === dialogo) dialogo.close(); });
  pintarCampos();
  return { mostrarMensaje };
}
