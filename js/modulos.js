/* =====================================================================
   PARTES SOB DEMANDA
   Arquivos que não são da abertura chegam só quando a pessoa usa o que está
   neles, para o tabuleiro aparecer antes. Até lá, cada função de fora que os
   outros arquivos chamam tem aqui uma "ponte" com o mesmo nome: ela carrega o
   arquivo, que, ao rodar, troca a ponte pela função de verdade.
   Só entram aqui funções chamadas a partir de um toque (nunca no meio do
   desenho da tela) e que podem esperar (devolvem uma promessa).
   Os arquivos continuam na lista do sw.js: funcionam sem internet.
   Para pôr outro arquivo: tire a tag dele do index.html e acrescente-o em
   LAZY_MODULES, com as funções que os outros chamam.
   ===================================================================== */

const LAZY_MODULES = {
  imagem: ['shareResultImage'],      // compartilhar como imagem (js/imagem.js)
};

const moduleNonce = document.currentScript ? document.currentScript.nonce : '';
const loadingModules = new Map();
const lazyBridges = new Set();

/** Carrega js/<nome>.js uma vez só (com o nonce dos outros scripts) e espera ele rodar. */
function loadModule(name) {
  if (!loadingModules.has(name)) {
    const loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `js/${name}.js`;
      if (moduleNonce) script.nonce = moduleNonce;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`não carregou js/${name}.js`));
      document.head.append(script);
    });
    loading.catch(() => loadingModules.delete(name));   // falhou (sem internet): tenta de novo no próximo toque
    loadingModules.set(name, loading);
  }
  return loadingModules.get(name);
}

/** A ponte de uma função: carrega o arquivo e chama a função de verdade. */
function lazyBridge(module, name) {
  const bridge = async (...args) => {
    try {
      await loadModule(module);
    } catch (e) {
      toast('Sem conexão. Tente de novo');
      return undefined;
    }
    const real = window[name];
    if (lazyBridges.has(real)) throw new Error(`js/${module}.js não trouxe ${name}`);
    return real(...args);
  };
  lazyBridges.add(bridge);
  return bridge;
}

for (const [module, names] of Object.entries(LAZY_MODULES)) {
  for (const name of names) window[name] = lazyBridge(module, name);
}
