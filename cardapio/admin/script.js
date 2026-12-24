
"use strict";

/* =========================================
   CONFIGURAÇÃO
========================================= */

const CONFIG = Object.freeze({
  dono: "netcodebr",
  repositorio: "burguer",
  branch: "main",
  pasta: "cardapio/img",
  arquivoCardapio: "cardapio/cardapio.json",
  arquivoNotificacao: "cardapio/notificacao.json",
  arquivoManutencao: "cardapio/manutencao.json"
});

const API = `https://api.github.com/repos/${CONFIG.dono}/${CONFIG.repositorio}/contents`;
const STORAGE_TOKEN = "chaves_burguer_github_token";

/* =========================================
   ELEMENTOS
========================================= */

const $ = id => document.getElementById(id);

const el = {
  formToken: $("formToken"),
  usuarioGitHub: $("usuarioGitHub"),
  token: $("token"),
  mostrarToken: $("mostrarToken"),
  sair: $("sair"),
  statusConexao: $("statusConexao"),

  imagens: $("imagens"),
  listaSelecionadas: $("listaSelecionadas"),
  arquivosPublicados: $("arquivosPublicados"),

  publicar: $("publicar"),
  descartar: $("descartar"),
  atualizarLista: $("atualizarLista"),

  totalPaginas: $("totalPaginas"),
  totalAlteracoes: $("totalAlteracoes"),

  areaProgresso: $("areaProgresso"),
  barraProgresso: $("barraProgresso"),
  porcentagemProgresso: $("porcentagemProgresso"),
  textoProgresso: $("textoProgresso"),

  statusPublicacao: $("statusPublicacao"),

  notificacaoAtiva: $("notificacaoAtiva"),
  notificacaoTitulo: $("notificacaoTitulo"),
  notificacaoMensagem: $("notificacaoMensagem"),
  notificacaoValidade: $("notificacaoValidade"),

  previewNotificacaoTitulo: $("previewNotificacaoTitulo"),
  previewNotificacaoMensagem: $("previewNotificacaoMensagem"),

  salvarNotificacao: $("salvarNotificacao"),
  removerNotificacao: $("removerNotificacao"),
  statusNotificacao: $("statusNotificacao"),

  manutencaoAtiva: $("manutencaoAtiva"),
  salvarManutencao: $("salvarManutencao"),
  statusManutencao: $("statusManutencao")
};

/* =========================================
   ESTADO
========================================= */

let token = sessionStorage.getItem(STORAGE_TOKEN) || "";

let paginas = [];
let paginasOriginais = [];

let arquivosAlterados = new Map();
let imagensSelecionadas = [];

let arquivosRemotos = new Map();

let publicando = false;
let carregando = false;
let arrasteEmAndamento = false;

let urlsTemporarias = [];

let notificacaoOriginal = null;
let carregandoNotificacao = false;
let salvandoNotificacao = false;

let carregandoManutencao = false;
let salvandoManutencao = false;

/* =========================================
   CAMINHOS
========================================= */

function codificarCaminho(caminho) {
  return caminho
    .split("/")
    .map(parte => encodeURIComponent(parte))
    .join("/");
}

function urlConteudo(caminho) {
  return `${API}/${codificarCaminho(caminho)}?ref=${encodeURIComponent(CONFIG.branch)}`;
}

/* =========================================
   INTERFACE
========================================= */

function mostrarStatus(elemento, mensagem, tipo = "") {
  if (!elemento) return;

  elemento.textContent = mensagem;
  elemento.className = `status ${tipo}`;
}

function bloquearInterface(valor) {
  publicando = valor;

  el.publicar.disabled = valor || !temAlteracoes();
  el.descartar.disabled = valor || !temAlteracoes();
  el.atualizarLista.disabled = valor;
  el.imagens.disabled = valor;

  if (el.salvarNotificacao) {
    el.salvarNotificacao.disabled = valor || salvandoNotificacao;
  }

  if (el.removerNotificacao) {
    el.removerNotificacao.disabled = valor || salvandoNotificacao;
  }

  if (el.salvarManutencao) {
    el.salvarManutencao.disabled = valor || salvandoManutencao;
  }

  if (el.manutencaoAtiva) {
    el.manutencaoAtiva.disabled = valor || salvandoManutencao;
  }
}

function atualizarProgresso(valor, mensagem) {
  const percentual = Math.max(0, Math.min(100, valor));

  el.areaProgresso.hidden = false;
  el.barraProgresso.style.width = `${percentual}%`;
  el.porcentagemProgresso.textContent = `${percentual}%`;
  el.textoProgresso.textContent = mensagem;
}

function esconderProgresso() {
  el.areaProgresso.hidden = true;
  el.barraProgresso.style.width = "0%";
  el.porcentagemProgresso.textContent = "0%";
}

function formatarTamanho(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/* =========================================
   CONTROLE DE ALTERAÇÕES
========================================= */

function temAlteracoes() {
  if (arquivosAlterados.size > 0) return true;

  if (paginas.length !== paginasOriginais.length) return true;

  return paginas.some((pagina, indice) => {
    const original = paginasOriginais[indice];

    return !original ||
      original.arquivo !== pagina.arquivo ||
      original.nome !== pagina.nome;
  });
}

function contarAlteracoes() {
  const base = nome => nome.replace(/\.[^.]+$/, "");
  const basesAtuais = new Set(paginas.map(p => base(p.arquivo)));

  const removidas = paginasOriginais.filter(
    p => !basesAtuais.has(base(p.arquivo))
  ).length;

  const total = arquivosAlterados.size + removidas;

  if (total > 0) return total;

  return temAlteracoes() ? 1 : 0;
}

function atualizarResumo() {
  el.totalPaginas.textContent = paginas.length;
  el.totalAlteracoes.textContent = contarAlteracoes();

  const alteracoes = temAlteracoes();

  el.publicar.disabled = publicando || !alteracoes;
  el.descartar.disabled = publicando || !alteracoes;
}

/* =========================================
   API GITHUB
========================================= */

async function requisicaoGitHub(url, opcoes = {}) {
  if (!token) {
    throw new Error("Conecte-se ao GitHub primeiro.");
  }

  const resposta = await fetch(url, {
    ...opcoes,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(opcoes.headers || {})
    }
  });

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    const erro = new Error(
      dados.message || `Erro HTTP ${resposta.status}`
    );

    erro.status = resposta.status;
    throw erro;
  }

  return dados;
}

async function consultarCaminho(caminho) {
  try {
    return await requisicaoGitHub(urlConteudo(caminho));
  } catch (erro) {
    if (erro.status === 404) return null;
    throw erro;
  }
}

async function listarArquivosRemotos() {
  let dados;

  try {
    dados = await requisicaoGitHub(urlConteudo(CONFIG.pasta));
  } catch (erro) {
    if (erro.status === 404) return [];
    throw erro;
  }

  if (!Array.isArray(dados)) return [];

  return dados.filter(item =>
    item.type === "file" &&
    /^pagina-\d{2,}\.(png|webp|jpg)$/i.test(item.name)
  );
}

/* =========================================
   CONVERTER BASE64
========================================= */

function base64ParaTexto(base64) {
  const limpo = base64.replace(/\s/g, "");
  const binario = atob(limpo);

  const bytes = Uint8Array.from(
    binario,
    caractere => caractere.charCodeAt(0)
  );

  return new TextDecoder().decode(bytes);
}

function textoParaBase64(texto) {
  const bytes = new TextEncoder().encode(texto);
  const partes = [];

  for (let i = 0; i < bytes.length; i += 0x8000) {
    partes.push(String.fromCharCode(...bytes.subarray(i, i + 0x8000)));
  }

  return btoa(partes.join(""));
}

/* =========================================
   CONSULTAR CARDÁPIO
========================================= */

async function carregarDados() {
  const dados = await consultarCaminho(CONFIG.arquivoCardapio);

  if (!dados) {
    paginas = [];
    paginasOriginais = [];
    return;
  }

  if (dados.type !== "file" || !dados.content) {
    throw new Error("Não foi possível ler o cardapio.json.");
  }

  const texto = base64ParaTexto(dados.content);
  const lista = JSON.parse(texto);

  if (!Array.isArray(lista)) {
    throw new Error("O cardapio.json não possui um formato válido.");
  }

  paginas = lista.map((item, indice) => {
    const arquivo = String(item.arquivo || "").trim();

    if (!/^pagina-\d{2,}\.(png|webp|jpg)$/i.test(arquivo)) {
      throw new Error(`Nome de arquivo inválido na página ${indice + 1}.`);
    }

    return {
      nome: String(item.nome || `Cardápio - Página ${indice + 1}`),
      arquivo,
      ...(item.versao && { versao: item.versao })
    };
  });

  paginasOriginais = paginas.map(p => ({ ...p }));
}

/* =========================================
   PREVIEW DAS IMAGENS
========================================= */

function limparURLsTemporarias() {
  urlsTemporarias.forEach(url => URL.revokeObjectURL(url));
  urlsTemporarias = [];
}

function obterImagem(pagina) {
  const arquivoLocal = arquivosAlterados.get(pagina.arquivo);

  if (arquivoLocal) {
    const url = URL.createObjectURL(arquivoLocal);
    urlsTemporarias.push(url);
    return url;
  }

  return `https://raw.githubusercontent.com/${CONFIG.dono}/${CONFIG.repositorio}/${CONFIG.branch}/${CONFIG.pasta}/${encodeURIComponent(pagina.arquivo)}${pagina.versao ? `?v=${encodeURIComponent(pagina.versao)}` : ""}`;
}

/* =========================================
   RENDERIZAR PÁGINAS
========================================= */

function renderizarPaginas() {
  limparURLsTemporarias();
  el.arquivosPublicados.replaceChildren();

  // Mantém os títulos padrão na ordem certa
  paginas.forEach((pagina, indice) => {
    if (/^Cardápio - Página \d+$/.test(pagina.nome)) {
      pagina.nome = `Cardápio - Página ${indice + 1}`;
    }
  });

  if (!paginas.length) {
    const vazio = document.createElement("div");
    vazio.className = "estado-vazio";

    const icone = document.createElement("span");
    icone.className = "estado-icone";
    icone.textContent = "▧";

    const titulo = document.createElement("strong");
    titulo.textContent = "Nenhuma página cadastrada";

    const descricao = document.createElement("p");
    descricao.textContent = "Adicione imagens para montar seu cardápio.";

    vazio.append(icone, titulo, descricao);
    el.arquivosPublicados.appendChild(vazio);

    atualizarResumo();
    return;
  }

  paginas.forEach((pagina, indice) => {
    const item = document.createElement("article");
    item.className = "pagina-item";
    item.dataset.index = indice;
    item.draggable = true;

    const foiAlterada = arquivosAlterados.has(pagina.arquivo);

    if (foiAlterada) {
      item.classList.add("alterada");
    }

    const imagemArea = document.createElement("div");
    imagemArea.className = "pagina-imagem";

    const imagem = document.createElement("img");
    imagem.src = obterImagem(pagina);
    imagem.alt = pagina.nome;
    imagem.loading = "lazy";

    imagem.addEventListener("error", () => {
      imagem.alt = "Não foi possível carregar esta imagem.";
      imagem.style.opacity = ".2";
    });

    const numero = document.createElement("span");
    numero.className = "numero-pagina";
    numero.textContent = String(indice + 1).padStart(2, "0");

    imagemArea.append(imagem, numero);

    if (foiAlterada) {
      const etiqueta = document.createElement("span");
      etiqueta.className = "etiqueta-alterada";
      etiqueta.textContent = "SUBSTITUÍDA";
      imagemArea.appendChild(etiqueta);
    }

    const informacoes = document.createElement("div");
    informacoes.className = "pagina-info";

    const nome = document.createElement("strong");
    nome.className = "pagina-nome";
    nome.textContent = pagina.nome;

    const arquivo = document.createElement("small");
    arquivo.className = "pagina-arquivo";
    arquivo.textContent = pagina.arquivo;

    const acoes = document.createElement("div");
    acoes.className = "pagina-acoes";

    const arrastar = document.createElement("button");
    arrastar.type = "button";
    arrastar.className = "acao-pagina arrastar";
    arrastar.textContent = "↕ Mover";
    arrastar.title = "Arraste para mudar a posição";
    arrastar.setAttribute("aria-label", `Mover ${pagina.nome}`);

    const substituir = document.createElement("button");
    substituir.type = "button";
    substituir.className = "acao-pagina";
    substituir.textContent = "Trocar foto";
    substituir.addEventListener("click", () => {
      selecionarSubstituicao(indice);
    });

    const excluir = document.createElement("button");
    excluir.type = "button";
    excluir.className = "acao-pagina excluir";
    excluir.textContent = "Excluir";
    excluir.addEventListener("click", () => {
      excluirPagina(indice);
    });

    acoes.append(arrastar, substituir, excluir);
    informacoes.append(nome, arquivo, acoes);
    item.append(imagemArea, informacoes);

    el.arquivosPublicados.appendChild(item);
  });

  atualizarResumo();
}

/* =========================================
   ARRASTAR E REORDENAR
========================================= */

let indiceArrastado = null;

function moverPagina(origem, destino) {
  if (
    origem === null ||
    destino === null ||
    origem === destino ||
    origem < 0 ||
    destino < 0 ||
    origem >= paginas.length ||
    destino >= paginas.length
  ) {
    return;
  }

  const [pagina] = paginas.splice(origem, 1);
  paginas.splice(destino, 0, pagina);

  renderizarPaginas();
}

el.arquivosPublicados.addEventListener("dragstart", evento => {
  const item = evento.target.closest(".pagina-item");

  if (!item || publicando) {
    evento.preventDefault();
    return;
  }

  indiceArrastado = Number(item.dataset.index);
  arrasteEmAndamento = true;

  item.classList.add("em-arraste");

  if (evento.dataTransfer) {
    evento.dataTransfer.effectAllowed = "move";
    evento.dataTransfer.setData("text/plain", String(indiceArrastado));
  }
});

el.arquivosPublicados.addEventListener("dragover", evento => {
  if (!arrasteEmAndamento) return;

  evento.preventDefault();

  const item = evento.target.closest(".pagina-item");
  if (!item) return;

  const destino = Number(item.dataset.index);

  document.querySelectorAll(".pagina-item").forEach(card => {
    card.classList.remove("em-arraste");
  });

  item.classList.add("em-arraste");

  if (indiceArrastado !== null && destino !== indiceArrastado) {
    moverPagina(indiceArrastado, destino);
    indiceArrastado = destino;
  }
});

el.arquivosPublicados.addEventListener("drop", evento => {
  if (!arrasteEmAndamento) return;
  evento.preventDefault();
  finalizarArraste();
});

el.arquivosPublicados.addEventListener("dragend", finalizarArraste);

function finalizarArraste() {
  indiceArrastado = null;
  arrasteEmAndamento = false;

  document.querySelectorAll(".pagina-item").forEach(item => {
    item.classList.remove("em-arraste");
  });

  atualizarResumo();
}

/* =========================================
   ARRASTAR NO CELULAR
========================================= */

let toqueOrigem = null;
let toqueDestino = null;

el.arquivosPublicados.addEventListener("pointerdown", evento => {
  const alca = evento.target.closest(".arrastar");

  if (!alca || publicando || evento.pointerType === "mouse") return;

  const item = alca.closest(".pagina-item");
  if (!item) return;

  toqueOrigem = Number(item.dataset.index);
  toqueDestino = toqueOrigem;
  arrasteEmAndamento = true;
});

document.addEventListener("pointermove", evento => {
  if (toqueOrigem === null || !arrasteEmAndamento) return;

  const elemento = document.elementFromPoint(
    evento.clientX,
    evento.clientY
  );

  const item = elemento?.closest(".pagina-item");

  if (!item) return;

  const destino = Number(item.dataset.index);

  if (
    Number.isInteger(destino) &&
    destino !== toqueDestino &&
    destino >= 0 &&
    destino < paginas.length
  ) {
    moverPagina(toqueOrigem, destino);
    toqueOrigem = destino;
    toqueDestino = destino;
  }
});

document.addEventListener("pointerup", () => {
  if (toqueOrigem === null) return;

  toqueOrigem = null;
  toqueDestino = null;
  arrasteEmAndamento = false;

  atualizarResumo();
});

/* =========================================
   COMPRIMIR IMAGENS
========================================= */

const LARGURA_MAXIMA = 1400;
const QUALIDADE = 0.85;
const EXTENSOES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

function imagemValida(arquivo) {
  return Boolean(EXTENSOES[arquivo.type]);
}

function gerarBlob(tela, tipo) {
  return new Promise(resolve => tela.toBlob(resolve, tipo, QUALIDADE));
}

async function comprimirImagem(arquivo) {
  const imagem = await createImageBitmap(arquivo);
  const escala = Math.min(1, LARGURA_MAXIMA / imagem.width);

  const tela = document.createElement("canvas");
  tela.width = Math.round(imagem.width * escala);
  tela.height = Math.round(imagem.height * escala);

  const contexto = tela.getContext("2d");
  contexto.imageSmoothingQuality = "high";
  contexto.drawImage(imagem, 0, 0, tela.width, tela.height);

  let blob = await gerarBlob(tela, "image/webp");

  // Alguns navegadores (Safari) não geram WebP: usa JPG com fundo branco
  if (!blob || blob.type !== "image/webp") {
    contexto.globalCompositeOperation = "destination-over";
    contexto.fillStyle = "#fff";
    contexto.fillRect(0, 0, tela.width, tela.height);
    blob = await gerarBlob(tela, "image/jpeg");
  }

  imagem.close();

  // Se não ficou menor, mantém o original
  if (!blob || blob.size >= arquivo.size) return arquivo;

  const base = arquivo.name.replace(/\.[^.]+$/, "");

  return new File([blob], `${base}.${EXTENSOES[blob.type]}`, { type: blob.type });
}

// Troca a imagem de uma página, ajustando a extensão do arquivo
function definirImagem(pagina, arquivo) {
  const anterior = arquivosAlterados.get(pagina.arquivo);

  arquivosAlterados.delete(pagina.arquivo);
  imagensSelecionadas = imagensSelecionadas.filter(item => item !== anterior);

  pagina.arquivo = pagina.arquivo.replace(/\.[^.]+$/, `.${EXTENSOES[arquivo.type]}`);
  arquivosAlterados.set(pagina.arquivo, arquivo);
}

async function otimizarPublicadas() {
  if (publicando) return;

  const pendentes = paginas.filter(pagina =>
    /\.png$/i.test(pagina.arquivo) && !arquivosAlterados.has(pagina.arquivo)
  );

  if (!pendentes.length) {
    mostrarStatus(el.statusPublicacao, "Não há imagens para otimizar. Conecte-se primeiro, se ainda não conectou.", "aviso");
    return;
  }

  bloquearInterface(true);

  let antes = 0;
  let depois = 0;
  let falhas = 0;

  for (const [indice, pagina] of pendentes.entries()) {
    mostrarStatus(el.statusPublicacao, `Otimizando ${indice + 1} de ${pendentes.length}...`, "aviso");

    try {
      const resposta = await fetch(obterImagem(pagina), { cache: "no-store" });
      if (!resposta.ok) throw new Error(`Erro HTTP ${resposta.status}`);

      const original = new File([await resposta.blob()], pagina.arquivo, { type: "image/png" });
      const menor = await comprimirImagem(original);

      if (menor === original) continue;

      antes += original.size;
      depois += menor.size;
      definirImagem(pagina, menor);
    } catch (erro) {
      console.error(`Falha ao otimizar ${pagina.arquivo}:`, erro);
      falhas++;
    }
  }

  bloquearInterface(false);
  renderizarPaginas();

  if (antes === 0) {
    mostrarStatus(
      el.statusPublicacao,
      falhas
        ? `Não foi possível otimizar ${falhas} imagem(ns).`
        : "As imagens publicadas já estão otimizadas.",
      falhas ? "erro" : "sucesso"
    );
    return;
  }

  mostrarStatus(
    el.statusPublicacao,
    `De ${formatarTamanho(antes)} para ${formatarTamanho(depois)}. ` +
      (falhas ? `${falhas} falharam. ` : "") +
      "Confira as imagens e clique em publicar.",
    falhas ? "aviso" : "sucesso"
  );
}

$("otimizar").addEventListener("click", otimizarPublicadas);

/* =========================================
   SUBSTITUIR UMA PÁGINA
========================================= */

function selecionarSubstituicao(indice) {
  if (publicando) return;

  const pagina = paginas[indice];
  if (!pagina) return;

  const seletor = document.createElement("input");
  seletor.type = "file";
  seletor.accept = "image/png,image/jpeg,image/webp";

  seletor.addEventListener("change", async () => {
    const arquivo = seletor.files?.[0];

    if (!arquivo) return;

    if (!imagemValida(arquivo)) {
      mostrarStatus(
        el.statusPublicacao,
        "Selecione uma imagem PNG, JPG ou WebP.",
        "erro"
      );
      return;
    }

    if (arquivo.size > 100 * 1024 * 1024) {
      mostrarStatus(
        el.statusPublicacao,
        "A imagem ultrapassa o limite de 100 MB.",
        "erro"
      );
      return;
    }

    try {
      definirImagem(pagina, await comprimirImagem(arquivo));
    } catch (erro) {
      console.error(erro);
      mostrarStatus(el.statusPublicacao, "Não foi possível ler essa imagem.", "erro");
      return;
    }

    mostrarStatus(
      el.statusPublicacao,
      `${pagina.arquivo} será substituída. As outras páginas serão mantidas.`,
      "sucesso"
    );

    renderizarPaginas();
  });

  seletor.click();
}

/* =========================================
   EXCLUIR UMA PÁGINA
========================================= */

function excluirPagina(indice) {
  if (publicando) return;

  const pagina = paginas[indice];
  if (!pagina) return;

  const confirmar = confirm(
    `Deseja remover "${pagina.nome}" do cardápio?\n\n` +
    "A exclusão só será efetivada no GitHub depois de publicar as alterações."
  );

  if (!confirmar) return;

  const arquivoSelecionado = arquivosAlterados.get(pagina.arquivo);

  paginas.splice(indice, 1);
  arquivosAlterados.delete(pagina.arquivo);

  if (arquivoSelecionado) {
    imagensSelecionadas = imagensSelecionadas.filter(
      arquivo => arquivo !== arquivoSelecionado
    );
  }

  renderizarPaginas();
  renderizarSelecionadas();
  atualizarResumo();

  mostrarStatus(
    el.statusPublicacao,
    `${pagina.nome} marcada para remoção. Publique para confirmar.`,
    "aviso"
  );
}

/* =========================================
   ADICIONAR NOVAS PÁGINAS
========================================= */

function proximoNumeroArquivo() {
  const numeros = [];

  arquivosRemotos.forEach((arquivo, nome) => {
    const resultado = nome.match(/^pagina-(\d+)\.(?:png|webp|jpg)$/i);
    if (resultado) numeros.push(Number(resultado[1]));
  });

  paginas.forEach(pagina => {
    const resultado = pagina.arquivo.match(/^pagina-(\d+)\.(?:png|webp|jpg)$/i);
    if (resultado) numeros.push(Number(resultado[1]));
  });

  return (numeros.length ? Math.max(...numeros) : 0) + 1;
}

el.imagens.addEventListener("change", async () => {
  if (publicando) return;

  const arquivos = Array.from(el.imagens.files || []);

  const invalidos = arquivos.filter(arquivo => !imagemValida(arquivo));

  if (invalidos.length) {
    mostrarStatus(
      el.statusPublicacao,
      "Selecione somente imagens PNG, JPG ou WebP.",
      "erro"
    );

    el.imagens.value = "";
    return;
  }

  if (!arquivos.length) return;

  let numero = proximoNumeroArquivo();

  bloquearInterface(true);
  mostrarStatus(el.statusPublicacao, "Comprimindo imagens...", "aviso");

  let comprimidas;

  try {
    comprimidas = [];

    for (const arquivo of arquivos) {
      comprimidas.push(await comprimirImagem(arquivo));
    }
  } catch (erro) {
    console.error(erro);
    mostrarStatus(el.statusPublicacao, "Não foi possível ler uma das imagens.", "erro");
    el.imagens.value = "";
    return;
  } finally {
    bloquearInterface(false);
  }

  comprimidas.forEach(arquivo => {
    if (arquivo.size > 100 * 1024 * 1024) {
      mostrarStatus(
        el.statusPublicacao,
        `${arquivo.name} ultrapassa o limite de 100 MB.`,
        "erro"
      );
      return;
    }

    const nome = `pagina-${String(numero).padStart(2, "0")}.${EXTENSOES[arquivo.type]}`;

    paginas.push({
      nome: `Cardápio - Página ${paginas.length + 1}`,
      arquivo: nome
    });

    arquivosAlterados.set(nome, arquivo);
    imagensSelecionadas.push(arquivo);

    numero++;
  });

  el.imagens.value = "";

  renderizarPaginas();
  renderizarSelecionadas();

  mostrarStatus(
    el.statusPublicacao,
    "Novas páginas adicionadas. Publique para salvar no GitHub.",
    "sucesso"
  );
});

/* =========================================
   LISTA DE SELECIONADAS
========================================= */

function renderizarSelecionadas() {
  el.listaSelecionadas.replaceChildren();

  if (!imagensSelecionadas.length) return;

  imagensSelecionadas.forEach(arquivo => {
    const item = document.createElement("div");
    item.className = "item-selecionado";

    const info = document.createElement("div");

    const nome = document.createElement("strong");
    nome.textContent = arquivo.name;

    const tamanho = document.createElement("small");
    tamanho.textContent = formatarTamanho(arquivo.size);

    info.append(nome, tamanho);

    const remover = document.createElement("button");
    remover.type = "button";
    remover.className = "remover-selecionado";
    remover.textContent = "Remover";

    remover.addEventListener("click", () => {
      const pagina = paginas.find(p =>
        arquivosAlterados.get(p.arquivo) === arquivo
      );

      if (pagina) {
        const posicao = paginas.indexOf(pagina);

        if (posicao !== -1) {
          excluirPagina(posicao);
        }
      }
    });

    item.append(info, remover);
    el.listaSelecionadas.appendChild(item);
  });
}

/* =========================================
   CONVERTER ARQUIVO PARA BASE64
========================================= */

function arquivoParaBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();

    leitor.onload = () => {
      const resultado = String(leitor.result);
      const base64 = resultado.split(",")[1];

      if (!base64) {
        reject(new Error(`Não foi possível ler ${arquivo.name}.`));
        return;
      }

      resolve(base64);
    };

    leitor.onerror = () => {
      reject(new Error(`Erro ao ler ${arquivo.name}.`));
    };

    leitor.readAsDataURL(arquivo);
  });
}

/* =========================================
   SALVAR ARQUIVOS NO GITHUB
========================================= */

async function salvarCaminho(caminho, conteudo, mensagem, sha = null) {
  const corpo = {
    message: mensagem,
    content: conteudo,
    branch: CONFIG.branch
  };

  if (sha) corpo.sha = sha;

  return requisicaoGitHub(
    `${API}/${codificarCaminho(caminho)}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(corpo)
    }
  );
}

async function excluirArquivoRemoto(nome) {
  const caminho = `${CONFIG.pasta}/${nome}`;
  const dados = await consultarCaminho(caminho);

  if (!dados || !dados.sha) return;

  return requisicaoGitHub(
    `${API}/${codificarCaminho(caminho)}`,
    {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `Removendo ${nome} do cardápio`,
        sha: dados.sha,
        branch: CONFIG.branch
      })
    }
  );
}

/* =========================================
   PUBLICAÇÃO INTELIGENTE
========================================= */

async function publicarCardapio() {
  if (publicando) return;

  if (!temAlteracoes()) {
    mostrarStatus(
      el.statusPublicacao,
      "Não existem alterações para publicar.",
      "aviso"
    );
    return;
  }

  bloquearInterface(true);

  try {
    await garantirConexao();

    const nomesAtuais = new Set(paginas.map(p => p.arquivo));

    const removidas = paginasOriginais.filter(
      pagina => !nomesAtuais.has(pagina.arquivo)
    );

    const totalOperacoes = arquivosAlterados.size + 1 + removidas.length;
    let operacao = 0;

    for (const [nome, arquivo] of arquivosAlterados.entries()) {
      operacao++;

      atualizarProgresso(
        Math.round((operacao / totalOperacoes) * 85),
        `Enviando ${nome}...`
      );

      const base64 = await arquivoParaBase64(arquivo);

      const existente = await consultarCaminho(
        `${CONFIG.pasta}/${nome}`
      );

      await salvarCaminho(
        `${CONFIG.pasta}/${nome}`,
        base64,
        `Atualizando imagem ${nome}`,
        existente?.sha || null
      );
    }

    operacao++;

    atualizarProgresso(
      Math.round((operacao / totalOperacoes) * 85),
      "Atualizando a ordem do cardápio..."
    );

    // Nova versão nas imagens enviadas, para o cliente não ver a foto antiga
    const versao = Date.now();

    paginas.forEach(pagina => {
      if (arquivosAlterados.has(pagina.arquivo)) {
        pagina.versao = versao;
      }
    });

    const novoJSON = JSON.stringify(paginas, null, 2);

    const dadosJSON = await consultarCaminho(CONFIG.arquivoCardapio);

    await salvarCaminho(
      CONFIG.arquivoCardapio,
      textoParaBase64(novoJSON),
      "Atualizando organização do cardápio",
      dadosJSON?.sha || null
    );

    const falhasExclusao = [];

    for (const pagina of removidas) {
      operacao++;

      atualizarProgresso(
        Math.round((operacao / totalOperacoes) * 85),
        `Removendo ${pagina.arquivo}...`
      );

      try {
        await excluirArquivoRemoto(pagina.arquivo);
      } catch (erro) {
        console.error(`Falha ao remover ${pagina.arquivo}:`, erro);
        falhasExclusao.push(pagina.arquivo);
      }
    }

    atualizarProgresso(100, "Publicação concluída!");

    paginasOriginais = paginas.map(p => ({ ...p }));

    arquivosAlterados.clear();
    imagensSelecionadas = [];

    await carregarListaRemota();

    renderizarPaginas();
    renderizarSelecionadas();
    atualizarResumo();

    if (falhasExclusao.length) {
      mostrarStatus(
        el.statusPublicacao,
        `Cardápio atualizado, mas não foi possível excluir: ${falhasExclusao.join(", ")}. Você pode tentar novamente.`,
        "aviso"
      );
    } else {
      mostrarStatus(
        el.statusPublicacao,
        "Cardápio publicado com sucesso! Somente as imagens necessárias foram alteradas.",
        "sucesso"
      );
    }

    setTimeout(esconderProgresso, 2200);

  } catch (erro) {
    console.error("Erro na publicação:", erro);

    let mensagem = erro.message;

    if (erro.status === 401) {
      mensagem = "Token inválido ou expirado.";
    } else if (erro.status === 403) {
      mensagem = "Sem permissão. Confira Contents: Read and write no token.";
    } else if (erro.status === 404) {
      mensagem = "Repositório ou caminho não encontrado. Confira o acesso ao repositório.";
    } else if (erro.status === 409 || erro.status === 422) {
      mensagem = "Conflito no GitHub. Atualize os dados e tente novamente.";
    }

    mostrarStatus(
      el.statusPublicacao,
      `Erro na publicação: ${mensagem}`,
      "erro"
    );

    esconderProgresso();

  } finally {
    publicando = false;
    bloquearInterface(false);
    atualizarResumo();
  }
}

el.publicar.addEventListener("click", publicarCardapio);

/* =========================================
   DESCARTAR ALTERAÇÕES
========================================= */

function descartarAlteracoes() {
  if (publicando || !temAlteracoes()) return;

  const confirmar = confirm(
    "Deseja descartar todas as alterações ainda não publicadas?"
  );

  if (!confirmar) return;

  paginas = paginasOriginais.map(p => ({ ...p }));

  arquivosAlterados.clear();
  imagensSelecionadas = [];

  el.imagens.value = "";

  renderizarPaginas();
  renderizarSelecionadas();
  atualizarResumo();

  mostrarStatus(
    el.statusPublicacao,
    "Alterações descartadas. O cardápio voltou à última versão publicada.",
    "aviso"
  );
}

el.descartar.addEventListener("click", descartarAlteracoes);

/* =========================================
   CARREGAR LISTA REMOTA
========================================= */

async function carregarListaRemota() {
  const arquivos = await listarArquivosRemotos();

  arquivosRemotos.clear();

  arquivos.forEach(arquivo => {
    arquivosRemotos.set(arquivo.name, arquivo);
  });
}

/* =========================================
   NOTIFICAÇÕES: PRÉ-VISUALIZAÇÃO
========================================= */

function atualizarPreviewNotificacao() {
  if (!el.previewNotificacaoTitulo) return;

  el.previewNotificacaoTitulo.textContent =
    el.notificacaoTitulo.value.trim() || "Título da notificação";

  el.previewNotificacaoMensagem.textContent =
    el.notificacaoMensagem.value.trim() ||
    "Sua mensagem aparecerá aqui.";
}

el.notificacaoTitulo.addEventListener(
  "input",
  atualizarPreviewNotificacao
);

el.notificacaoMensagem.addEventListener(
  "input",
  atualizarPreviewNotificacao
);

/* =========================================
   NOTIFICAÇÕES: PREENCHER FORMULÁRIO
========================================= */

function preencherFormularioNotificacao(dados = null) {
  const notificacao = dados || {
    ativo: false,
    titulo: "",
    mensagem: "",
    validade: ""
  };

  el.notificacaoAtiva.checked = notificacao.ativo === true;
  el.notificacaoTitulo.value = notificacao.titulo || "";
  el.notificacaoMensagem.value = notificacao.mensagem || "";
  el.notificacaoValidade.value = notificacao.validade || "";

  atualizarPreviewNotificacao();
}

/* =========================================
   NOTIFICAÇÕES: CARREGAR DO GITHUB
========================================= */

async function carregarNotificacaoAdmin() {
  if (!token || carregandoNotificacao) return;

  carregandoNotificacao = true;

  try {
    mostrarStatus(
      el.statusNotificacao,
      "Carregando notificação publicada...",
      "aviso"
    );

    const dados = await consultarCaminho(CONFIG.arquivoNotificacao);

    if (!dados) {
      notificacaoOriginal = null;
      preencherFormularioNotificacao();

      mostrarStatus(
        el.statusNotificacao,
        "Ainda não existe uma notificação publicada. Você pode criar uma abaixo.",
        "aviso"
      );

      return;
    }

    if (dados.type !== "file" || !dados.content) {
      throw new Error("Não foi possível ler notificacao.json.");
    }

    const texto = base64ParaTexto(dados.content);
    const notificacao = JSON.parse(texto);

    notificacaoOriginal = {
      sha: dados.sha,
      dados: {
        ativo: notificacao.ativo === true,
        titulo: String(notificacao.titulo || ""),
        mensagem: String(notificacao.mensagem || ""),
        validade: String(notificacao.validade || "")
      }
    };

    preencherFormularioNotificacao(notificacaoOriginal.dados);

    mostrarStatus(
      el.statusNotificacao,
      notificacaoOriginal.dados.ativo
        ? "Notificação carregada. Ela está ativa no cardápio."
        : "Notificação carregada, mas está desativada.",
      "sucesso"
    );

  } catch (erro) {
    console.error("Erro ao carregar notificação:", erro);

    mostrarStatus(
      el.statusNotificacao,
      `Erro ao carregar notificação: ${erro.message}`,
      "erro"
    );

  } finally {
    carregandoNotificacao = false;
  }
}

/* =========================================
   NOTIFICAÇÕES: SALVAR
========================================= */

async function salvarNotificacaoAdmin() {
  if (salvandoNotificacao || publicando) return;

  const titulo = el.notificacaoTitulo.value.trim();
  const mensagem = el.notificacaoMensagem.value.trim();
  const validade = el.notificacaoValidade.value;

  if (!titulo) {
    mostrarStatus(
      el.statusNotificacao,
      "Digite o título da notificação.",
      "erro"
    );
    el.notificacaoTitulo.focus();
    return;
  }

  if (!mensagem) {
    mostrarStatus(
      el.statusNotificacao,
      "Digite a mensagem da notificação.",
      "erro"
    );
    el.notificacaoMensagem.focus();
    return;
  }

  if (validade && !/^\d{4}-\d{2}-\d{2}$/.test(validade)) {
    mostrarStatus(
      el.statusNotificacao,
      "A data de validade é inválida.",
      "erro"
    );
    return;
  }

  salvandoNotificacao = true;
  el.salvarNotificacao.disabled = true;
  el.removerNotificacao.disabled = true;

  try {
    await garantirConexao();

    const notificacao = {
      ativo: el.notificacaoAtiva.checked,
      titulo,
      mensagem,
      validade
    };

    mostrarStatus(
      el.statusNotificacao,
      "Salvando notificação no GitHub...",
      "aviso"
    );

    const existente = await consultarCaminho(
      CONFIG.arquivoNotificacao
    );

    await salvarCaminho(
      CONFIG.arquivoNotificacao,
      textoParaBase64(
        JSON.stringify(notificacao, null, 2)
      ),
      "Atualizando notificação do cardápio",
      existente?.sha || null
    );

    const atualizado = await consultarCaminho(
      CONFIG.arquivoNotificacao
    );

    notificacaoOriginal = {
      sha: atualizado?.sha || null,
      dados: notificacao
    };

    mostrarStatus(
      el.statusNotificacao,
      notificacao.ativo
        ? "Notificação publicada e ativada com sucesso!"
        : "Notificação salva, mas permanece desativada.",
      "sucesso"
    );

  } catch (erro) {
    console.error("Erro ao salvar notificação:", erro);

    mostrarStatus(
      el.statusNotificacao,
      `Não foi possível salvar: ${erro.message}`,
      "erro"
    );

  } finally {
    salvandoNotificacao = false;
    el.salvarNotificacao.disabled = publicando;
    el.removerNotificacao.disabled = publicando;
  }
}

el.salvarNotificacao.addEventListener(
  "click",
  salvarNotificacaoAdmin
);

/* =========================================
   NOTIFICAÇÕES: REMOVER
========================================= */

async function removerNotificacaoAdmin() {
  if (salvandoNotificacao || publicando) return;

  const confirmar = confirm(
    "Deseja remover definitivamente a notificação publicada?\n\n" +
    "Ela deixará de aparecer no cardápio."
  );

  if (!confirmar) return;

  salvandoNotificacao = true;
  el.salvarNotificacao.disabled = true;
  el.removerNotificacao.disabled = true;

  try {
    await garantirConexao();

    mostrarStatus(
      el.statusNotificacao,
      "Removendo notificação do GitHub...",
      "aviso"
    );

    const existente = await consultarCaminho(
      CONFIG.arquivoNotificacao
    );

    if (existente?.sha) {
      await requisicaoGitHub(
        `${API}/${codificarCaminho(CONFIG.arquivoNotificacao)}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            message: "Removendo notificação do cardápio",
            sha: existente.sha,
            branch: CONFIG.branch
          })
        }
      );
    }

    notificacaoOriginal = null;
    preencherFormularioNotificacao();

    mostrarStatus(
      el.statusNotificacao,
      "Notificação removida com sucesso.",
      "sucesso"
    );

  } catch (erro) {
    console.error("Erro ao remover notificação:", erro);

    mostrarStatus(
      el.statusNotificacao,
      `Não foi possível remover: ${erro.message}`,
      "erro"
    );

  } finally {
    salvandoNotificacao = false;
    el.salvarNotificacao.disabled = publicando;
    el.removerNotificacao.disabled = publicando;
  }
}

el.removerNotificacao.addEventListener(
  "click",
  removerNotificacaoAdmin
);

/* =========================================
   MODO DE MANUTENÇÃO: CARREGAR
========================================= */

async function carregarManutencaoAdmin() {
  if (!token || carregandoManutencao) return;

  carregandoManutencao = true;

  try {
    mostrarStatus(
      el.statusManutencao,
      "Consultando modo de manutenção...",
      "aviso"
    );

    const dados = await consultarCaminho(
      CONFIG.arquivoManutencao
    );

    if (!dados) {
      el.manutencaoAtiva.checked = false;

      mostrarStatus(
        el.statusManutencao,
        "Modo de manutenção desativado. A configuração será criada ao salvar.",
        "aviso"
      );

      return;
    }

    if (dados.type !== "file" || !dados.content) {
      throw new Error("Não foi possível ler manutencao.json.");
    }

    const configuracao = JSON.parse(
      base64ParaTexto(dados.content)
    );

    el.manutencaoAtiva.checked =
      configuracao.ativo === true;

    mostrarStatus(
      el.statusManutencao,
      configuracao.ativo === true
        ? "Manutenção ATIVADA. Os visitantes verão a página de manutenção."
        : "Manutenção DESATIVADA. O cardápio está disponível normalmente.",
      "sucesso"
    );

  } catch (erro) {
    console.error("Erro ao carregar manutenção:", erro);

    mostrarStatus(
      el.statusManutencao,
      `Erro ao consultar manutenção: ${erro.message}`,
      "erro"
    );

  } finally {
    carregandoManutencao = false;
  }
}

/* =========================================
   MODO DE MANUTENÇÃO: SALVAR
========================================= */

async function salvarManutencaoAdmin() {
  if (salvandoManutencao || publicando || salvandoNotificacao) return;

  salvandoManutencao = true;
  el.salvarManutencao.disabled = true;
  el.manutencaoAtiva.disabled = true;

  try {
    await garantirConexao();

    const configuracao = {
      ativo: el.manutencaoAtiva.checked
    };

    mostrarStatus(
      el.statusManutencao,
      "Salvando configuração no GitHub...",
      "aviso"
    );

    const existente = await consultarCaminho(
      CONFIG.arquivoManutencao
    );

    await salvarCaminho(
      CONFIG.arquivoManutencao,
      textoParaBase64(
        JSON.stringify(configuracao, null, 2)
      ),
      configuracao.ativo
        ? "Ativando modo de manutenção"
        : "Desativando modo de manutenção",
      existente?.sha || null
    );

    mostrarStatus(
      el.statusManutencao,
      configuracao.ativo
        ? "Modo de manutenção ativado com sucesso! O site público exibirá a página de manutenção."
        : "Modo de manutenção desativado. O cardápio estará disponível novamente.",
      "sucesso"
    );

  } catch (erro) {
    console.error("Erro ao salvar manutenção:", erro);

    mostrarStatus(
      el.statusManutencao,
      `Não foi possível salvar: ${erro.message}`,
      "erro"
    );

  } finally {
    salvandoManutencao = false;
    el.salvarManutencao.disabled = publicando;
    el.manutencaoAtiva.disabled = publicando;
  }
}

el.salvarManutencao.addEventListener(
  "click",
  salvarManutencaoAdmin
);

/* =========================================
   ATUALIZAR PAINEL
========================================= */

async function carregarPainel() {
  if (!token) {
    throw new Error("Conecte-se ao GitHub primeiro.");
  }

  if (temAlteracoes()) {
    const confirmar = confirm(
      "Existem alterações ainda não publicadas.\n\n" +
      "Atualizar agora descartará essas alterações e carregará a versão do GitHub.\n\n" +
      "Deseja continuar?"
    );

    if (!confirmar) return;
  }

  carregando = true;
  el.atualizarLista.disabled = true;

  try {
    mostrarStatus(
      el.statusPublicacao,
      "Atualizando informações do GitHub...",
      "aviso"
    );

    await carregarDados();
    await carregarListaRemota();
    await carregarNotificacaoAdmin();
    await carregarManutencaoAdmin();

    arquivosAlterados.clear();
    imagensSelecionadas = [];

    renderizarPaginas();
    renderizarSelecionadas();
    atualizarResumo();

    mostrarStatus(
      el.statusPublicacao,
      "Lista atualizada com sucesso.",
      "sucesso"
    );

  } finally {
    carregando = false;
    el.atualizarLista.disabled = publicando;
  }
}

el.atualizarLista.addEventListener("click", async () => {
  try {
    await carregarPainel();
  } catch (erro) {
    mostrarStatus(
      el.statusPublicacao,
      `Erro ao atualizar: ${erro.message}`,
      "erro"
    );
  }
});

/* =========================================
   CONEXÃO
========================================= */

async function testarConexao() {
  await requisicaoGitHub(
    `${API}?ref=${encodeURIComponent(CONFIG.branch)}`
  );

  return true;
}

async function garantirConexao() {
  const usuario = el.usuarioGitHub.value.trim();

  if (usuario !== CONFIG.dono) {
    throw new Error(
      `Este painel está configurado para ${CONFIG.dono}.`
    );
  }

  token =
    el.token.value.trim() ||
    sessionStorage.getItem(STORAGE_TOKEN) ||
    "";

  if (!token) {
    throw new Error("Cole seu token do GitHub.");
  }

  mostrarStatus(
    el.statusConexao,
    "Verificando acesso ao repositório...",
    "aviso"
  );

  await testarConexao();

  sessionStorage.setItem(STORAGE_TOKEN, token);

  mostrarStatus(
    el.statusConexao,
    `Conectado a ${CONFIG.dono}/${CONFIG.repositorio}.`,
    "sucesso"
  );
}

/* =========================================
   FORMULÁRIO DE CONEXÃO
========================================= */

el.formToken.addEventListener("submit", async evento => {
  evento.preventDefault();

  try {
    await garantirConexao();

    await carregarDados();
    await carregarListaRemota();
    await carregarNotificacaoAdmin();
    await carregarManutencaoAdmin();

    renderizarPaginas();
    renderizarSelecionadas();
    atualizarResumo();

    mostrarStatus(
      el.statusPublicacao,
      "Cardápio carregado. Você já pode gerenciar suas páginas.",
      "sucesso"
    );

  } catch (erro) {
    mostrarStatus(
      el.statusConexao,
      `Erro de conexão: ${erro.message}`,
      "erro"
    );
  }
});

/* =========================================
   MOSTRAR / OCULTAR TOKEN
========================================= */

el.mostrarToken.addEventListener("click", () => {
  const visivel = el.token.type === "text";

  el.token.type = visivel ? "password" : "text";
  el.mostrarToken.textContent = visivel ? "Mostrar" : "Ocultar";
});

/* =========================================
   DESCONECTAR
========================================= */

el.sair.addEventListener("click", () => {
  if (
    publicando ||
    salvandoNotificacao ||
    salvandoManutencao
  ) {
    return;
  }

  if (temAlteracoes()) {
    const confirmar = confirm(
      "Você tem alterações não publicadas. Deseja realmente desconectar?"
    );

    if (!confirmar) return;
  }

  sessionStorage.removeItem(STORAGE_TOKEN);

  token = "";
  paginas = [];
  paginasOriginais = [];

  arquivosAlterados.clear();
  imagensSelecionadas = [];
  arquivosRemotos.clear();

  notificacaoOriginal = null;

  el.token.value = "";
  el.imagens.value = "";
  el.manutencaoAtiva.checked = false;

  limparURLsTemporarias();

  renderizarPaginas();
  renderizarSelecionadas();
  atualizarResumo();

  preencherFormularioNotificacao();

  mostrarStatus(
    el.statusConexao,
    "Desconectado do GitHub.",
    "aviso"
  );

  mostrarStatus(el.statusPublicacao, "");

  mostrarStatus(
    el.statusNotificacao,
    "Conecte-se ao GitHub para carregar as notificações.",
    "aviso"
  );

  mostrarStatus(
    el.statusManutencao,
    "Conecte-se ao GitHub para consultar o modo de manutenção.",
    "aviso"
  );

  esconderProgresso();
});

/* =========================================
   INICIALIZAÇÃO
========================================= */

renderizarPaginas();
renderizarSelecionadas();
atualizarResumo();
atualizarPreviewNotificacao();

if (token) {
  el.token.value = token;

  (async () => {
    try {
      await garantirConexao();

      await carregarDados();
      await carregarListaRemota();
      await carregarNotificacaoAdmin();
      await carregarManutencaoAdmin();

      renderizarPaginas();
      renderizarSelecionadas();
      atualizarResumo();

      mostrarStatus(
        el.statusPublicacao,
        "Cardápio carregado automaticamente.",
        "sucesso"
      );

    } catch (erro) {
      mostrarStatus(
        el.statusConexao,
        `Reconecte ao GitHub: ${erro.message}`,
        "aviso"
      );
    }
  })();
}