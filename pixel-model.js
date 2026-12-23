/* ZELDA en Nova Hub: conecta el personaje 3D compartido (zelda/zelda.js) con pixel.js. Misma API de siempre: setExpr, setPose, setYaw… */
export function create(canvas) {
  const bot = window.Zelda.create(canvas, {view: 'full'});
  window.Zelda.ready().catch(() => { // sin 3D en este equipo: su imagen fija
    const im = new Image(); im.src = 'zelda/zelda-full.webp?v=1'; im.alt = ''; im.className = 'px-still'; canvas.after(im);
  });
  return bot;
}
