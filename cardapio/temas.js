"use strict";

(function () {
  // Gera o fundo do topo/hero: um brilho colorido sobre um degradê.
  const heroi = (brilho, topo, base) =>
    `radial-gradient(ellipse 70% 60% at top, ${brilho}, transparent 70%), ` +
    `linear-gradient(180deg, ${topo} 0%, ${base} 100%)`;

  const TEMAS = Object.freeze({
    // ===== LANCHES =====
    hamburguer: {
      nome: "Hambúrguer Clássico",
      destaque: "#f9a825",
      destaqueHover: "#ffc947",
      destaqueSuave: "rgba(249, 168, 37, 0.16)",
      destaqueBorda: "rgba(249, 168, 37, 0.5)",
      fundo: "#120e08",
      superficie: "#1d170f",
      superficie2: "#271f14",
      cabecalho: "rgba(18, 14, 8, 0.9)",
      heroi: heroi("rgba(249, 168, 37, 0.28)", "#2a1f12", "#120e08"),
      faixa: "linear-gradient(90deg, #8d5524 0 20%, #f9a825 20% 40%, #66bb6a 40% 60%, #ef5350 60% 80%, #8d5524 80% 100%)",
      efeito: { simbolos: ["🍔", "🍟"], cor: null, quantidade: 12 }
    },

    bacon: {
      nome: "Bacon Crocante",
      destaque: "#ef5350",
      destaqueHover: "#ff7b78",
      destaqueSuave: "rgba(239, 83, 80, 0.16)",
      destaqueBorda: "rgba(239, 83, 80, 0.5)",
      fundo: "#140a09",
      superficie: "#1f1210",
      superficie2: "#2a1a17",
      cabecalho: "rgba(20, 10, 9, 0.9)",
      heroi: heroi("rgba(239, 83, 80, 0.26)", "#2b1613", "#140a09"),
      faixa: "repeating-linear-gradient(90deg, #ef5350 0 40px, #8d3b2a 40px 80px)",
      efeito: { simbolos: ["🥓"], cor: null, quantidade: 12 }
    },

    churrasco: {
      nome: "Churrasco na Brasa",
      destaque: "#ff6f00",
      destaqueHover: "#ff8f3a",
      destaqueSuave: "rgba(255, 111, 0, 0.16)",
      destaqueBorda: "rgba(255, 111, 0, 0.5)",
      fundo: "#120806",
      superficie: "#1e110b",
      superficie2: "#2a1811",
      cabecalho: "rgba(18, 8, 6, 0.9)",
      heroi: heroi("rgba(255, 111, 0, 0.3)", "#2c1409", "#120806"),
      faixa: "linear-gradient(90deg, #3e2723, #ff6f00, #ffb300, #ff6f00, #3e2723)",
      efeito: { simbolos: ["🔥", "🍖"], cor: null, quantidade: 14 }
    },

    "frango-crocante": {
      nome: "Frango Crocante",
      destaque: "#ffb300",
      destaqueHover: "#ffc83d",
      destaqueSuave: "rgba(255, 179, 0, 0.16)",
      destaqueBorda: "rgba(255, 179, 0, 0.5)",
      fundo: "#151008",
      superficie: "#201810",
      superficie2: "#2a2014",
      cabecalho: "rgba(21, 16, 8, 0.9)",
      heroi: heroi("rgba(255, 179, 0, 0.26)", "#2a200f", "#151008"),
      faixa: "linear-gradient(90deg, #a0522d, #ffb300, #ffe082, #ffb300, #a0522d)",
      efeito: { simbolos: ["🍗"], cor: null, quantidade: 10 }
    },

    cheddar: {
      nome: "Cheddar Cremoso",
      destaque: "#ffa000",
      destaqueHover: "#ffb74d",
      destaqueSuave: "rgba(255, 160, 0, 0.16)",
      destaqueBorda: "rgba(255, 160, 0, 0.5)",
      fundo: "#151007",
      superficie: "#201809",
      superficie2: "#2a200f",
      cabecalho: "rgba(21, 16, 7, 0.9)",
      heroi: heroi("rgba(255, 160, 0, 0.28)", "#2b1f08", "#151007"),
      faixa: "linear-gradient(90deg, #ff8f00, #ffd54f, #ff8f00, #ffd54f, #ff8f00)",
      efeito: { simbolos: ["🧀"], cor: null, quantidade: 10 }
    },

    picante: {
      nome: "Pimenta e Jalapeño",
      destaque: "#ff3d00",
      destaqueHover: "#ff6a3d",
      destaqueSuave: "rgba(255, 61, 0, 0.16)",
      destaqueBorda: "rgba(255, 61, 0, 0.5)",
      fundo: "#120605",
      superficie: "#1e0c0a",
      superficie2: "#2a1210",
      cabecalho: "rgba(18, 6, 5, 0.9)",
      heroi: heroi("rgba(255, 61, 0, 0.32)", "#2e0e08", "#120605"),
      faixa: "linear-gradient(90deg, #2e7d32, #ff3d00, #ffea00, #ff3d00, #2e7d32)",
      efeito: { simbolos: ["🌶️", "🔥"], cor: null, quantidade: 14 }
    },

    vegetariano: {
      nome: "Verde da Horta",
      destaque: "#7cb342",
      destaqueHover: "#9ccc65",
      destaqueSuave: "rgba(124, 179, 66, 0.16)",
      destaqueBorda: "rgba(124, 179, 66, 0.5)",
      fundo: "#0a120b",
      superficie: "#111b12",
      superficie2: "#18251a",
      cabecalho: "rgba(10, 18, 11, 0.9)",
      heroi: heroi("rgba(124, 179, 66, 0.28)", "#14261a", "#0a120b"),
      faixa: "linear-gradient(90deg, #33691e, #7cb342, #dce775, #7cb342, #33691e)",
      efeito: { simbolos: ["🥬", "🥕", "🍅"], cor: null, quantidade: 12 }
    },

    milkshake: {
      nome: "Milkshake Gelado",
      destaque: "#4dd0e1",
      destaqueHover: "#80deea",
      destaqueSuave: "rgba(77, 208, 225, 0.16)",
      destaqueBorda: "rgba(77, 208, 225, 0.5)",
      fundo: "#0a1215",
      superficie: "#11191d",
      superficie2: "#182329",
      cabecalho: "rgba(10, 18, 21, 0.9)",
      heroi: heroi("rgba(77, 208, 225, 0.26)", "#122a31", "#0a1215"),
      faixa: "linear-gradient(90deg, #f8bbd0, #fff8e1, #4dd0e1, #fff8e1, #f8bbd0)",
      efeito: { simbolos: ["🥤", "🍓", "🍦"], cor: null, quantidade: 12 }
    },

    // ===== PROMOÇÕES =====
    promocao: {
      nome: "Promoção Relâmpago",
      destaque: "#ffea00",
      destaqueHover: "#fff176",
      destaqueSuave: "rgba(255, 234, 0, 0.16)",
      destaqueBorda: "rgba(255, 234, 0, 0.6)",
      fundo: "#120303",
      superficie: "#1e0707",
      superficie2: "#2a0c0c",
      cabecalho: "rgba(18, 3, 3, 0.92)",
      heroi: heroi("rgba(255, 23, 68, 0.38)", "#3a0808", "#120303"),
      faixa: "repeating-linear-gradient(45deg, #ffea00 0 18px, #d50000 18px 36px)",
      efeito: { simbolos: ["⚡", "💥", "🔥"], cor: "#ffea00", quantidade: 16 }
    },

    combo: {
      nome: "Combo Dobrado",
      destaque: "#ff9800",
      destaqueHover: "#ffb74d",
      destaqueSuave: "rgba(255, 152, 0, 0.16)",
      destaqueBorda: "rgba(255, 152, 0, 0.55)",
      fundo: "#100b06",
      superficie: "#1b130b",
      superficie2: "#251a0f",
      cabecalho: "rgba(16, 11, 6, 0.9)",
      heroi: heroi("rgba(255, 152, 0, 0.3)", "#2a1a08", "#100b06"),
      faixa: "linear-gradient(90deg, #ff9800, #ffeb3b, #ff5722, #ffeb3b, #ff9800)",
      efeito: { simbolos: ["🍔", "🍟", "🥤"], cor: null, quantidade: 14 }
    },

    "black-friday": {
      nome: "Black Friday",
      destaque: "#ffd600",
      destaqueHover: "#ffe54d",
      destaqueSuave: "rgba(255, 214, 0, 0.14)",
      destaqueBorda: "rgba(255, 214, 0, 0.55)",
      fundo: "#000000",
      superficie: "#0d0d0d",
      superficie2: "#161616",
      cabecalho: "rgba(0, 0, 0, 0.94)",
      heroi: heroi("rgba(255, 214, 0, 0.2)", "#101010", "#000000"),
      faixa: "linear-gradient(90deg, #000 0 30%, #ffd600 30% 70%, #000 70% 100%)",
      efeito: { simbolos: ["🏷️", "💰", "%"], cor: "#ffd600", quantidade: 14 }
    },

    // ===== DATAS =====
    natal: {
      nome: "Natal",
      destaque: "#e53935",
      destaqueHover: "#ff5252",
      destaqueSuave: "rgba(229, 57, 53, 0.16)",
      destaqueBorda: "rgba(229, 57, 53, 0.5)",
      fundo: "#0b1510",
      superficie: "#132119",
      superficie2: "#1a2c22",
      cabecalho: "rgba(11, 21, 16, 0.88)",
      heroi: heroi("rgba(46, 125, 50, 0.38)", "#17301f", "#0b1510"),
      faixa: "linear-gradient(90deg, #c62828 0 33%, #ffffff 33% 66%, #2e7d32 66% 100%)",
      efeito: { simbolos: ["❄", "❅", "❆"], cor: "#ffffff", quantidade: 30 }
    },

    "ano-novo": {
      nome: "Ano Novo",
      destaque: "#d4af37",
      destaqueHover: "#f5d76e",
      destaqueSuave: "rgba(212, 175, 55, 0.16)",
      destaqueBorda: "rgba(212, 175, 55, 0.5)",
      fundo: "#07080c",
      superficie: "#101218",
      superficie2: "#181b24",
      cabecalho: "rgba(7, 8, 12, 0.9)",
      heroi: heroi("rgba(212, 175, 55, 0.28)", "#161923", "#07080c"),
      faixa: "linear-gradient(90deg, #8d6e1f, #f5d76e, #d4af37, #f5d76e, #8d6e1f)",
      efeito: { simbolos: ["✦", "✧", "★"], cor: "#f5d76e", quantidade: 26 }
    },

    pascoa: {
      nome: "Páscoa",
      destaque: "#f48fb1",
      destaqueHover: "#f8bbd0",
      destaqueSuave: "rgba(244, 143, 177, 0.16)",
      destaqueBorda: "rgba(244, 143, 177, 0.5)",
      fundo: "#14110f",
      superficie: "#1d1816",
      superficie2: "#251e1b",
      cabecalho: "rgba(20, 17, 15, 0.9)",
      heroi:
        "radial-gradient(ellipse 60% 60% at 30% 0%, rgba(244, 143, 177, 0.25), transparent 70%), " +
        "radial-gradient(ellipse 60% 60% at 75% 0%, rgba(129, 199, 132, 0.22), transparent 70%), " +
        "linear-gradient(180deg, #221b18 0%, #14110f 100%)",
      faixa: "linear-gradient(90deg, #f48fb1, #fff59d, #81c784, #90caf9)",
      efeito: { simbolos: ["🌸", "🌷", "🌼"], cor: null, quantidade: 14 }
    },

    "festa-junina": {
      nome: "Festa Junina",
      destaque: "#ff7043",
      destaqueHover: "#ff8a65",
      destaqueSuave: "rgba(255, 112, 67, 0.16)",
      destaqueBorda: "rgba(255, 112, 67, 0.5)",
      fundo: "#140d08",
      superficie: "#1f150e",
      superficie2: "#281b12",
      cabecalho: "rgba(20, 13, 8, 0.9)",
      heroi: heroi("rgba(255, 202, 40, 0.25)", "#2a1a0e", "#140d08"),
      faixa:
        "repeating-linear-gradient(90deg, #ffca28 0 60px, #ff7043 60px 120px, " +
        "#66bb6a 120px 180px, #42a5f5 180px 240px)",
      efeito: { simbolos: ["✨", "⭐"], cor: "#ffca28", quantidade: 18 }
    },

    halloween: {
      nome: "Halloween",
      destaque: "#ff9100",
      destaqueHover: "#ffab40",
      destaqueSuave: "rgba(255, 145, 0, 0.16)",
      destaqueBorda: "rgba(255, 145, 0, 0.5)",
      fundo: "#0c0710",
      superficie: "#150d1a",
      superficie2: "#1d1325",
      cabecalho: "rgba(12, 7, 16, 0.9)",
      heroi: heroi("rgba(156, 39, 176, 0.3)", "#1e0f2a", "#0c0710"),
      faixa: "repeating-linear-gradient(90deg, #ff9100 0 30px, #1a1a1a 30px 60px, #7b1fa2 60px 90px, #1a1a1a 90px 120px)",
      efeito: { simbolos: ["🎃", "🦇", "👻"], cor: null, quantidade: 12 }
    },

    "dia-dos-namorados": {
      nome: "Dia dos Namorados",
      destaque: "#ec407a",
      destaqueHover: "#f06292",
      destaqueSuave: "rgba(236, 64, 122, 0.16)",
      destaqueBorda: "rgba(236, 64, 122, 0.5)",
      fundo: "#130810",
      superficie: "#1d0f18",
      superficie2: "#271521",
      cabecalho: "rgba(19, 8, 16, 0.9)",
      heroi: heroi("rgba(236, 64, 122, 0.3)", "#2c0f20", "#130810"),
      faixa: "linear-gradient(90deg, #ad1457, #ff80ab, #ec407a, #ff80ab, #ad1457)",
      efeito: { simbolos: ["❤️", "💕"], cor: null, quantidade: 14 }
    },

     "carnaval": {
      nome: "Carnaval",
      destaque: "#e040fb",
      destaqueHover: "#ea80fc",
      destaqueSuave: "rgba(224, 64, 251, 0.16)",
      destaqueBorda: "rgba(224, 64, 251, 0.5)",
      fundo: "#0c0712",
      superficie: "#160d1d",
      superficie2: "#1f1428",
      cabecalho: "rgba(12, 7, 18, 0.9)",
      heroi: heroi("rgba(224, 64, 251, 0.3)", "#250f33", "#0c0712"),
      faixa: "linear-gradient(90deg, #e040fb, #00e676, #ffd600, #00b0ff, #e040fb)",
      efeito: { simbolos: ["🎭", "🎉", "🎊"], cor: null, quantidade: 16 }
    },

    "dia-dos-pais": {
      nome: "Dia dos Pais",
      destaque: "#42a5f5",
      destaqueHover: "#64b5f6",
      destaqueSuave: "rgba(66, 165, 245, 0.16)",
      destaqueBorda: "rgba(66, 165, 245, 0.5)",
      fundo: "#070b12",
      superficie: "#0e1521",
      superficie2: "#152032",
      cabecalho: "rgba(7, 11, 18, 0.9)",
      heroi: heroi("rgba(66, 165, 245, 0.28)", "#0f1f35", "#070b12"),
      faixa: "linear-gradient(90deg, #0d47a1, #42a5f5, #bbdefb, #42a5f5, #0d47a1)",
      efeito: { simbolos: ["👔", "🍔", "🎁"], cor: null, quantidade: 10 }
    },
  });

  // Variáveis lidas pelo style.css (index) e pelo institucional.css (páginas internas).
  const VARIAVEIS_NOMES = Object.freeze([
    "--destaque",
    "--dourado",
    "--destaque-hover",
    "--destaque-suave",
    "--borda-destaque",
    "--fundo",
    "--superficie",
    "--superficie-2",
    "--fundo-card"
  ]);

  const ESTILOS_BASE = `
    @keyframes tema-cair {
      from { transform: translate3d(0, -10vh, 0); }
      to { transform: translate3d(var(--sway, 0px), 115vh, 0); }
    }
    #tema-efeitos {
      position: fixed;
      inset: 0;
      z-index: 1;
      overflow: hidden;
      pointer-events: none;
    }
    .tema-particula {
      position: absolute;
      top: 0;
      opacity: 0.6;
      line-height: 1;
      animation: tema-cair linear infinite;
      will-change: transform;
      user-select: none;
    }
  `;

  const reduzirMovimento = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const aleatorio = (min, max) => Math.random() * (max - min) + min;

  function montarEstilosTema(id, tema) {
    return `
      html[data-tema="${id}"] .topo,
      html[data-tema="${id}"] .rodape {
        background: ${tema.cabecalho};
      }
      html[data-tema="${id}"] .topo::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 5px;
        background: ${tema.faixa};
      }
      html[data-tema="${id}"] .apresentacao,
      html[data-tema="${id}"] .notificacao-modal {
        background: ${tema.heroi};
      }
    `;
  }

  function obterEstiloTema() {
    let estilo = document.getElementById("tema-estilos");
    if (!estilo) {
      estilo = document.createElement("style");
      estilo.id = "tema-estilos";
      document.head.append(estilo);
    }
    return estilo;
  }

  function limpar() {
    const raiz = document.documentElement;
    VARIAVEIS_NOMES.forEach(nome => raiz.style.removeProperty(nome));
    raiz.removeAttribute("data-tema");

    const estilo = document.getElementById("tema-estilos");
    if (estilo) estilo.remove();

    const efeitos = document.getElementById("tema-efeitos");
    if (efeitos) efeitos.remove();
  }

  function criarEfeitos(efeito) {
    if (!efeito || reduzirMovimento()) return;

    const container = document.createElement("div");
    container.id = "tema-efeitos";
    container.setAttribute("aria-hidden", "true");

    const total = window.innerWidth < 600
      ? Math.round(efeito.quantidade / 2)
      : efeito.quantidade;

    for (let i = 0; i < total; i++) {
      const particula = document.createElement("span");
      particula.className = "tema-particula";
      particula.textContent = efeito.simbolos[i % efeito.simbolos.length];
      particula.style.left = `${aleatorio(0, 100)}%`;
      particula.style.fontSize = `${aleatorio(10, 20)}px`;
      particula.style.animationDuration = `${aleatorio(9, 18)}s`;
      particula.style.animationDelay = `-${aleatorio(0, 18)}s`;
      particula.style.setProperty("--sway", `${aleatorio(-40, 40)}px`);

      if (efeito.cor) particula.style.color = efeito.cor;

      container.append(particula);
    }

    document.body.append(container);
  }

  function aplicar(id) {
    limpar();

    const tema = TEMAS[id];

    if (!tema) {
      document.dispatchEvent(new CustomEvent("tema-aplicado", { detail: { id: "nenhum" } }));
      return;
    }

    const raiz = document.documentElement;
    raiz.setAttribute("data-tema", id);

    const variaveis = {
      "--destaque": tema.destaque,
      "--dourado": tema.destaque,
      "--destaque-hover": tema.destaqueHover,
      "--destaque-suave": tema.destaqueSuave,
      "--borda-destaque": tema.destaqueBorda,
      "--fundo": tema.fundo,
      "--superficie": tema.superficie,
      "--superficie-2": tema.superficie2,
      "--fundo-card": tema.superficie
    };

    Object.entries(variaveis).forEach(([nome, valor]) => {
      raiz.style.setProperty(nome, valor);
    });

    const estilo = obterEstiloTema();
    estilo.textContent = ESTILOS_BASE + montarEstilosTema(id, tema);

    criarEfeitos(tema.efeito);

    document.dispatchEvent(new CustomEvent("tema-aplicado", { detail: { id } }));
  }

  function normalizar(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-");
  }

  // Aceita o ID ("ano-novo") e, por segurança, o nome ("Ano Novo").
  function resolverId(valor) {
    const id = normalizar(valor);
    if (TEMAS[id]) return id;

    const porNome = Object.keys(TEMAS).find(
      chave => normalizar(TEMAS[chave].nome) === id
    );

    return porNome || "nenhum";
  }

  async function carregarTema() {
    try {
      const resposta = await fetch(`./temas.json?t=${Date.now()}`, {
        cache: "no-store"
      });
      if (!resposta.ok) return;

      const config = await resposta.json();
      aplicar(resolverId(config?.ativo));
    } catch (erro) {
      console.warn("Não foi possível carregar o tema sazonal:", erro);
    }
  }

  window.TemasSazonais = Object.freeze({ TEMAS, aplicar });

  carregarTema();
})();