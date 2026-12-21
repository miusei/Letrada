/**
 * Letrada — compartilhar o resultado como imagem.
 *
 * Desenha num canvas um cartão com as cores do tema de quem joga: modo, placar,
 * os quadradinhos (sem letras: não entrega a palavra) e o endereço do jogo.
 * Com Web Share de arquivo (celular), abre o menu de compartilhar; sem ele,
 * baixa o PNG.
 *
 * Depende de: util.js, config.js (SITE), jogo.js, tela.js (currentStreak), janelas.js
 */

const SHARE_IMAGE = { w: 1080, h: 1350, pad: 90 };

/** Cor de uma variável do tema já resolvida (light-dark() incluído) em rgb(). */
function themeColor(name, fallback) {
  const probe = document.createElement('span');
  probe.style.cssText = `position:absolute;visibility:hidden;color:var(${name}, ${fallback})`;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color || fallback;
}

/** Retângulo de cantos redondos. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Grades a desenhar: uma por tabuleiro, com as linhas jogadas (e as vazias, num tabuleiro só). */
function shareGrids() {
  if (game.frase) {                         // Modo Frase: um tabuleiro por palavra jogada (a última, se errou)
    const done = game.frase.feitas.map(w => ({ rows: w.e, empty: 0 }));
    return game.won ? done : [...done, { rows: game.e.filter(Boolean), empty: 0 }];
  }
  const boards = isMulti() ? boardCount() : 1;
  return [...Array(boards).keys()].map(b => {
    const rows = boardEvals(b).filter(Boolean);
    const empty = boards === 1 ? Math.max(0, availableRows() - rows.length) : 0;
    return { rows, empty };
  });
}

/** Título do cartão ("Palavra do dia nº 12", "Clássico com Ana e Beto"…). */
function shareImageTitle() {
  if (game.mode === 'daily') return `Palavra do dia ${dailyLabel(game.day)}`;
  if (game.frase) return `Frase · ${phraseOrigin()}`;
  const players = game.coop ? ` · ${game.coop.names.join(' e ')}` : '';
  return `${modeName(game.mode)}${players}`;
}

/** Desenha o cartão e devolve o canvas. */
async function drawShareImage() {
  const { w, h, pad } = SHARE_IMAGE;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const color = {
    bg: themeColor('--bg', '#ffffff'), surf: themeColor('--surf', '#f3f5f7'), ink: themeColor('--ink', '#17191e'),
    mute: themeColor('--mute', '#69707a'), line: themeColor('--line', '#dcdfe4'),
    c: themeColor('--ok', '#2f9d6a'), p: themeColor('--mid', '#d6a020'), a: themeColor('--no', '#7a808a'),
  };
  await Promise.all(['700 80px Lexend', '600 40px Inter', '700 150px Lexend'].map(f => document.fonts.load(f).catch(() => null)));

  ctx.fillStyle = color.bg;
  ctx.fillRect(0, 0, w, h);
  roundRect(ctx, pad / 2, pad / 2, w - pad, h - pad, 48);
  ctx.fillStyle = color.surf;
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color.ink;
  ctx.font = '700 80px Lexend, sans-serif';
  ctx.fillText('Letrada', w / 2, pad + 110);
  ctx.fillStyle = color.mute;
  ctx.font = '600 40px Inter, sans-serif';
  ctx.fillText(shareImageTitle().slice(0, 44), w / 2, pad + 180);

  const multi = isMulti() || !!game.frase;
  const score = game.frase ? `${game.frase.feitas.length}/${game.frase.alvos.length}` : multi ? `${solvedCount()}/${boardCount()}` : `${game.won ? game.g.length : 'X'}/${availableRows()}`;
  ctx.fillStyle = color.ink;
  ctx.font = '700 150px Lexend, sans-serif';
  ctx.fillText(score + (game.hard ? '*' : ''), w / 2, pad + 360);
  ctx.fillStyle = color.mute;
  ctx.font = '600 38px Inter, sans-serif';
  const line = game.frase ? `palavras · ${game.frase.palpites} palpites` : multi ? 'palavras resolvidas' : game.won ? (game.g.length === 1 ? 'de primeira!' : 'tentativas') : 'não foi dessa vez';
  const streak = game.mode === 'daily' && game.won && currentStreak() > 1 ? ` · ${currentStreak()} dias seguidos` : '';
  const hints = game.hints ? ` · ${game.hints} dica${game.hints > 1 ? 's' : ''}` : '';
  ctx.fillText(line + streak + hints, w / 2, pad + 420);

  // quadradinhos: cabem numa área fixa, do tamanho que der
  const grids = shareGrids();
  const cols = grids.length === 1 ? 1 : grids.length > 4 ? 3 : 2, gridRows = Math.ceil(grids.length / cols);
  const areaTop = pad + 480, areaH = h - areaTop - pad - 130, areaW = w - pad * 2 - 60, gapGrid = 50;
  const maxRows = Math.max(...grids.map(g => g.rows.length + g.empty), 1);
  const maxL = Math.max(...grids.map(g => (g.rows[0] ? g.rows[0].length : game.L)), game.L);
  const cell = Math.floor(Math.min(
    (areaW - gapGrid * (cols - 1)) / cols / (maxL + (maxL - 1) * 0.14),
    (areaH - gapGrid * (gridRows - 1)) / gridRows / (maxRows + (maxRows - 1) * 0.14),
    110));
  const gap = Math.round(cell * 0.14), gridW = maxL * cell + (maxL - 1) * gap, gridH = maxRows * cell + (maxRows - 1) * gap;
  const totalW = cols * gridW + (cols - 1) * gapGrid, totalH = gridRows * gridH + (gridRows - 1) * gapGrid;
  const left = (w - totalW) / 2, top = areaTop + (areaH - totalH) / 2;
  grids.forEach((g, i) => {
    const L = g.rows[0] ? g.rows[0].length : game.L, shift = ((maxL - L) * (cell + gap)) / 2;
    const gx = left + (i % cols) * (gridW + gapGrid) + shift, gy = top + Math.floor(i / cols) * (gridH + gapGrid);
    for (let r = 0; r < g.rows.length + g.empty; r++) {
      for (let c = 0; c < L; c++) {
        const x = gx + c * (cell + gap), y = gy + r * (cell + gap), state = g.rows[r] && g.rows[r][c];
        roundRect(ctx, x, y, cell, cell, Math.round(cell * 0.16));
        if (state) {
          ctx.fillStyle = color[state] || color.a;
          ctx.fill();
        } else {
          ctx.strokeStyle = color.line;
          ctx.lineWidth = 4;
          ctx.stroke();
        }
      }
    }
  });

  ctx.fillStyle = color.mute;
  ctx.font = '600 40px Inter, sans-serif';
  ctx.fillText(SITE.url.replace(/^https?:\/\//, '').replace(/\/$/, ''), w / 2, h - pad - 50);
  return canvas;
}

/** Compartilha a imagem (celular) ou baixa o PNG. */
async function shareResultImage() {
  let blob;
  try {
    const canvas = await drawShareImage();
    blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  } catch (e) {
    blob = null;
  }
  if (!blob) return toast('Não deu para criar a imagem neste aparelho');
  const name = game.mode === 'daily' ? `letrada-${dailyNumber(game.day)}.png` : 'letrada.png';
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: SITE.url });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast('Imagem baixada');
}
