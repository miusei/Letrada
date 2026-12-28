// Base dos temas de festa (SKINS com `event`): baixada junto com o primeiro deles (loadThemeFx, em aparencia.js).
// Aqui só há movimento e carimbo genéricos; o que faz cada festa ser única (desenhos e falas) fica no
// arquivo dela. Com "Reduzir animações", nada voa: ficam o cenário parado e o carimbo.

const FESTA_MS = 5800;
/** Número ao acaso entre a e b (o `rand` do jogo devolve texto, para CSS). */
const festaRand = (a, b) => a + Math.random() * (b - a);

/** Como cada peça da comemoração se move: recebe onde nasce e devolve os quadros e o tempo (ms). */
const FESTA_MOVES = {
  /** cai do alto, balançando */
  cair: ({ w, h }) => {
    const x = festaRand(0, w), sway = festaRand(-60, 60), turn = festaRand(-260, 260);
    return { ms: festaRand(2200, 3600), delay: festaRand(0, 1100), easing: 'linear',
      frames: [`translate(${x}px, -60px)`, `translate(${x + sway}px, ${h * 0.5}px) rotate(${turn / 2}deg)`, `translate(${x}px, ${h + 60}px) rotate(${turn}deg)`] };
  },
  /** sobe do pé da tela */
  subir: ({ w, h }) => {
    const x = festaRand(0, w), sway = festaRand(-50, 50);
    return { ms: festaRand(2300, 3700), delay: festaRand(0, 1000), easing: 'ease-in',
      frames: [`translate(${x}px, ${h + 70}px)`, `translate(${x + sway}px, ${h * 0.45}px) rotate(${sway / 4}deg)`, `translate(${x - sway}px, -90px)`] };
  },
  /** estoura de um ponto (a linha certa, ou os pontos de `from`, em fração da tela) e cai um pouco */
  estourar: ({ w, h, row, i, n, part }) => {
    const spots = part.from || [], k = spots.length ? i % spots.length : 0;
    const [x, y] = spots.length ? [spots[k][0] * w, spots[k][1] * h] : [row.x, row.y];
    const a = i * Math.PI * 2 / n * (spots.length || 1) + festaRand(-0.15, 0.15), far = festaRand(0.6, 1) * (part.far || 170);
    const dx = Math.cos(a) * far, dy = Math.sin(a) * far;
    return { ms: festaRand(1500, 2100), delay: k * 330, easing: 'cubic-bezier(.1,.7,.3,1)', out: true,
      frames: [`translate(${x}px, ${y}px) scale(.2)`, `translate(${x + dx * 0.85}px, ${y + dy * 0.85}px) rotate(${festaRand(-90, 90)}deg)`, `translate(${x + dx}px, ${y + dy + 46}px) rotate(${festaRand(-160, 160)}deg) scale(.7)`] };
  },
  /** atravessa a tela da esquerda para a direita */
  cruzar: ({ w, h, i, part }) => {
    const y = h * festaRand(...(part.band || [0.15, 0.7])), up = festaRand(-90, 30);
    return { ms: festaRand(1900, 2700), delay: i * 260, easing: 'linear',
      frames: [`translate(-120px, ${y}px)`, `translate(${w * 0.5}px, ${y + up}px) rotate(-6deg)`, `translate(${w + 120}px, ${y + up * 1.6}px) rotate(-10deg)`] };
  },
  /** brota no lugar, fica um pouco e some */
  brotar: ({ w, h, i }) => {
    const x = festaRand(0.04, 0.96) * w, y = festaRand(0.1, 0.94) * h, turn = festaRand(-40, 40);
    return { ms: festaRand(2000, 2800), delay: i * 70, easing: 'cubic-bezier(.2,1.3,.4,1)', out: true,
      frames: [`translate(${x}px, ${y}px) scale(0) rotate(${turn - 90}deg)`, `translate(${x}px, ${y}px) scale(1) rotate(${turn}deg)`, `translate(${x}px, ${y}px) scale(1) rotate(${turn}deg)`] };
  },
  /** salta do pé da tela e volta a cair, como pipoca */
  pular: ({ w, h, part }) => {
    const x = festaRand(...(part.lane || [0.05, 0.95])) * w, dx = festaRand(-150, 150), top = h * festaRand(0.15, 0.6);
    return { ms: festaRand(1300, 2000), delay: festaRand(0, 1500), easing: 'cubic-bezier(.3,.1,.7,.9)',
      frames: [`translate(${x}px, ${h + 40}px)`, `translate(${x + dx / 2}px, ${top}px) rotate(${dx}deg)`, `translate(${x + dx}px, ${h + 50}px) rotate(${dx * 2}deg)`] };
  },
  /** uma peça grande acende na altura da linha certa, girando devagar, clara para o carimbo aparecer */
  raiar: ({ row }) => ({ ms: 3400, delay: 0, easing: 'ease-out', out: true, shine: 0.4,
    frames: [`translate(${row.x}px, ${row.y}px) scale(.1)`, `translate(${row.x}px, ${row.y}px) scale(1) rotate(24deg)`, `translate(${row.x}px, ${row.y}px) scale(1.15) rotate(50deg)`] }),
};

/** A comemoração por cima do jogo: `parts` = [{ svg(i), n, move, size: [mín, máx], ... }]. */
function festaCelebrate(parts, rowEl) {
  if (motionReduced()) return;
  const box = document.createElement('div'), r = (rowEl || $('#board')).getBoundingClientRect();
  box.className = 'festa-frente';
  box.setAttribute('aria-hidden', 'true');
  document.body.append(box);
  const few = (navigator.hardwareConcurrency || 8) <= 4 ? 0.6 : 1;
  const place = { w: window.innerWidth, h: window.innerHeight, row: { x: r.left + r.width / 2, y: r.top + r.height / 2 } };
  parts.forEach(part => {
    const n = part.n === 1 ? 1 : Math.ceil(part.n * few);
    for (let i = 0; i < n; i++) {
      const piece = document.createElement('i'), size = festaRand(...part.size);
      piece.style.cssText = `width:${size}px;height:${size}px;margin:${-size / 2}px`;
      piece.innerHTML = part.svg(i);
      box.append(piece);
      const { frames, ms, delay, easing, out, shine = 1 } = FESTA_MOVES[part.move]({ ...place, i, n, part });
      piece.animate(frames.map((transform, k) => ({ transform, opacity: out && k === 2 ? 0 : shine })),
        { duration: ms, delay: delay + (part.wait || 0), easing, fill: 'both' });
    }
  });
  setTimeout(() => box.remove(), FESTA_MS);
}

THEME_FX.festa = {
  start() {},
  /**
   * As partes próprias de uma festa.
   * @param {Array} win peças da comemoração (festaCelebrate)
   * @param {string} word o que o carimbo diz
   * @param {string[]} lines frase do carimbo: de primeira, até a 3ª, no meio, na última
   */
  create: ({ win, word, lines }) => ({
    celebrate: row => festaCelebrate(win, row),
    stamp(tries, rows) {
      const line = lines[tries === 1 ? 0 : tries <= 3 ? 1 : tries < rows ? 2 : 3];
      return { cls: 'stamp-festa', html: `<div><small>${tries}/${rows}</small><b>${word}</b><em>${line}</em></div>` };
    },
  }),
};
