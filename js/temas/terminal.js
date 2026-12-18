// Efeito do tema Terminal: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).

/**
 * Chuva de letras ao fundo do tema Terminal (pausa com a aba escondida).
 * Com "Reduzir animações", desenha a chuva uma vez só, parada: continua bonito, sem movimento.
 */
function startCodeRain(layer) {
  const canvas = document.createElement('canvas');
  canvas.className = 'coderain';
  canvas.setAttribute('aria-hidden', 'true');
  layer.append(canvas);
  const ctx = canvas.getContext('2d'), glyphs = 'ABCDEFGHIJLMNOPQRSTUVXZÁÉÍÓÚÂÊÔÃÕÇ0123456789';
  const size = 16;
  if (motionReduced()) {
    const still = () => {
      canvas.width = innerWidth; canvas.height = innerHeight;
      ctx.font = `600 ${size - 2}px "JetBrains Mono", monospace`;
      for (let x = 0; x < canvas.width; x += size) {
        const length = 4 + Math.floor(Math.random() * 14), end = Math.floor(Math.random() * (canvas.height / size + length));
        for (let k = 0; k < length; k++) {
          ctx.fillStyle = k === 0 ? 'rgba(201, 255, 216, 0.9)' : `rgba(31, 191, 85, ${(1 - k / length) * 0.8})`;   // rastro que some
          ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], x, (end - k) * size);
        }
      }
    };
    still();
    addEventListener('resize', still);
    return () => { removeEventListener('resize', still); canvas.remove(); };
  }
  let drops = [], last = 0, frame = 0;
  const resize = () => {
    canvas.width = innerWidth; canvas.height = innerHeight;
    drops = Array.from({ length: Math.ceil(innerWidth / size) }, () => Math.random() * -40);
  };
  const draw = now => {
    frame = requestAnimationFrame(draw);
    if (now - last < 60 || document.hidden) return;            // ~16 quadros por segundo bastam
    last = now;
    ctx.fillStyle = 'rgba(2, 6, 4, 0.16)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `600 ${size - 2}px "JetBrains Mono", monospace`;
    drops.forEach((y, i) => {
      ctx.fillStyle = Math.random() < 0.04 ? '#c9ffd8' : '#1fbf55';
      ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], i * size, y * size);
      drops[i] = y * size > canvas.height && Math.random() > 0.975 ? 0 : y + 1;
    });
  };
  resize();
  addEventListener('resize', resize);
  frame = requestAnimationFrame(draw);
  return () => { cancelAnimationFrame(frame); removeEventListener('resize', resize); canvas.remove(); };
}

THEME_FX.terminal = {
  start(layer) {
    ensureFonts('JetBrains Mono');
    return startCodeRain(layer);
  },
};
