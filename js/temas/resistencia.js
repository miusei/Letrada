// Efeito do tema Resistência (secreto): a Distopia depois da revolta, baixado só por quem usa o tema.
// O mesmo concreto (o cenário vem de js/temas/distopia.js, baixado junto), com pichações, cartazes,
// câmeras quebradas e placas riscadas; carimbos CENSURADO (palpite recusado), LIBERTO (vitória) e
// ADIADO (derrota). Sem vigilância: a escada, a ficha e o interrogatório são só da Distopia.
// Parado ("Reduzir animações"): tudo no lugar, sem faísca, poeira nem varredura.

THEME_FX.resistencia = {
  start(layer) {
    layer.classList.add('decor-distopia');
    let stop = null, off = false;
    loadThemeFx('distopia').then(() => {
      if (!off && layer.isConnected) stop = THEME_FX.distopia.start(layer, true);
    }).catch(() => { /* sem o cenário (offline na primeira vez): fica só com as cores */ });
    return () => { off = true; if (stop) stop(); };
  },
  sound: (kind, kit) => (THEME_FX.distopia ? THEME_FX.distopia.sound(kind, kit) : false),
  moment: name => { if (THEME_FX.distopia) THEME_FX.distopia.moment(name); },
  stamp: (tries, rows) => (THEME_FX.distopia ? THEME_FX.distopia.stamp(tries, rows) : null),
};
