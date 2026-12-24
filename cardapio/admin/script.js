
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

const EXTENSOES = Object.freeze({
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp"
});

const TAMANHO_MAXIMO = 100 * 1024 * 1024;
const LARGURA_MAXIMA = 1400;
const QUALIDADE = 0.85;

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

let operacaoEmAndamento = false;
let publicando = false;
let carregando = false;

let urlsTemporarias = [];

let notificacaoOriginal = null;

let carregandoNotificacao = false;
let salvandoNotificacao = false;

let carregandoManutencao = false;
let salvandoManutencao = false;

/*
  Arquivos que não foram removidos do GitHub após
  a publicação do JSON. Serão tentados novamente
  na próxima publicação.
*/
const arquivosPendentesExclusao = new Set();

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

function atualizarResumo() {
  if (!el.totalPaginas || !el.totalAlteracoes) return;

  el.totalPaginas.textContent = paginas.length;
  el.totalAlteracoes.textContent = contarAlteracoes();

  const alteracoes = temAlteracoes();

  if (el.publicar) {
    el.publicar.disabled = operacaoEmAndamento || !alteracoes;
  }

  if (el.descartar) {
    el.descartar.disabled =
      operacaoEmAndamento || !temAlteracoesLocais();
  }
}

function atualizarBloqueioInterface() {
  const bloqueado = operacaoEmAndamento;

  if (el.publicar) {
    el.publicar.disabled = bloqueado || !temAlteracoes();
  }

  if (el.descartar) {
    el.descartar.disabled =
      bloqueado || !temAlteracoesLocais();
  }

  if (el.atualizarLista) {
    el.atualizarLista.disabled = bloqueado;
  }

  if (el.imagens) {
    el.imagens.disabled = bloqueado;
  }

  if (el.salvarNotificacao) {
    el.salvarNotificacao.disabled = bloqueado;
  }

  if (el.removerNotificacao) {
    el.removerNotificacao.disabled = bloqueado;
  }

  if (el.salvarManutencao) {
    el.salvarManutencao.disabled = bloqueado;
  }

  if (el.manutencaoAtiva) {
    el.manutencaoAtiva.disabled = bloqueado;
  }
}

function iniciarOperacao(tipo = "geral") {
  if (operacaoEmAndamento) return false;

  operacaoEmAndamento = true;
  publicando = tipo === "publicacao";
  carregando = tipo === "carregamento";
  salvandoNotificacao = tipo === "notificacao";
  salvandoManutencao = tipo === "manutencao";

  atualizarBloqueioInterface();

  return true;
}

function finalizarOperacao() {
  operacaoEmAndamento = false;
  publicando = false;
  carregando = false;
  salvandoNotificacao = false;
  salvandoManutencao = false;

  atualizarBloqueioInterface();
}

function atualizarProgresso(valor, mensagem) {
  const percentual = Math.max(0, Math.min(100, Math.round(valor)));

  if (!el.areaProgresso) return;

  el.areaProgresso.hidden = false;
  el.barraProgresso.style.width = `${percentual}%`;
  el.porcentagemProgresso.textContent = `${percentual}%`;
  el.textoProgresso.textContent = mensagem;
}

function esconderProgresso() {
  if (!el.areaProgresso) return;

  el.areaProgresso.hidden = true;
  el.barraProgresso.style.width = "0%";
  el.porcentagemProgresso.textContent = "0%";
  el.textoProgresso.textContent = "";
}

function formatarTamanho(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function mensagemErroGitHub(erro) {
  if (erro.status === 401) {
    return "Token inválido ou expirado. Reconecte ao GitHub.";
  }

  if (erro.status === 403 && erro.rateLimit) {
    return "Limite de requisições do GitHub atingido. Aguarde um pouco.";
  }

  if (erro.status === 403) {
    return "Sem permissão. Confira Contents: Read and write no token.";
  }

  if (erro.status === 404) {
    return "Repositório, branch ou arquivo não encontrado.";
  }

  if (erro.status === 409 || erro.status === 422) {
    return "Conflito no GitHub. Atualize os dados e tente novamente.";
  }

  if (erro.status === 429) {
    return "Muitas requisições. Aguarde e tente novamente.";
  }

  return erro.message || "Ocorreu um erro inesperado.";
}

/* =========================================
   CONTROLE DE ALTERAÇÕES
========================================= */

function temAlteracoesLocais() {
  if (arquivosAlterados.size > 0) return true;

  if (paginas.length !== paginasOriginais.length) return true;

  return paginas.some((pagina, indice) => {
    const original = paginasOriginais[indice];

    return !original ||
      original.arquivo !== pagina.arquivo ||
      original.nome !== pagina.nome;
  });
}

function temAlteracoes() {
  return temAlteracoesLocais() ||
    arquivosPendentesExclusao.size > 0;
}

function contarAlteracoes() {
  const nomesAtuais = new Set(paginas.map(p => p.arquivo));

  const removidas = paginasOriginais.filter(
    pagina => !nomesAtuais.has(pagina.arquivo)
  );

  const ordemOuNomesAlterados =
    paginas.length !== paginasOriginais.length ||
    paginas.some((pagina, indice) => {
      const original = paginasOriginais[indice];

      return !original ||
        original.arquivo !== pagina.arquivo ||
        original.nome !== pagina.nome;
    });

  return (
    arquivosAlterados.size +
    removidas.length +
    arquivosPendentesExclusao.size +
    (ordemOuNomesAlterados && !arquivosAlterados.size && !removidas.length ? 1 : 0)
  );
}

/* =========================================
   API GITHUB
========================================= */

async function requisicaoGitHub(url, opcoes = {}) {
  if (!token) {
    throw new Error("Conecte-se ao GitHub primeiro.");
  }

  let resposta;

  try {
    resposta = await fetch(url, {
      ...opcoes,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(opcoes.headers || {})
      }
    });
  } catch {
    throw new Error(
      "Não foi possível conectar ao GitHub. Verifique sua internet."
    );
  }

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    const erro = new Error(
      dados.message || `Erro HTTP ${resposta.status}`
    );

    erro.status = resposta.status;
    erro.rateLimit =
      resposta.status === 403 &&
      resposta.headers.get("X-RateLimit-Remaining") === "0";

    if (resposta.status === 401) {
      token = "";

      try {
        sessionStorage.removeItem(STORAGE_TOKEN);
      } catch {
        // Armazenamento indisponível.
      }
    }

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
    /^pagina-\d{2,}\.(png|webp|jpg|jpeg)$/i.test(item.name)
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

  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function textoParaBase64(texto) {
  const bytes = new TextEncoder().encode(texto);
  const partes = [];

  for (let i = 0; i < bytes.length; i += 0x8000) {
    partes.push(
      String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    );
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

  let lista;

  try {
    lista = JSON.parse(base64ParaTexto(dados.content));
  } catch {
    throw new Error("O cardapio.json possui conteúdo inválido.");
  }

  if (!Array.isArray(lista)) {
    throw new Error("O cardapio.json não possui um formato válido.");
  }

  const nomes = new Set();

  const novaLista = lista.map((item, indice) => {
    const arquivo = String(item.arquivo || "").trim();

    if (!/^pagina-\d{2,}\.(png|webp|jpg|jpeg)$/i.test(arquivo)) {
      throw new Error(
        `Nome de arquivo inválido na página ${indice + 1}.`
      );
    }

    if (nomes.has(arquivo.toLowerCase())) {
      throw new Error(`O arquivo ${arquivo} está repetido no cardápio.`);
    }

    nomes.add(arquivo.toLowerCase());

    return {
      nome: String(item.nome || `Cardápio - Página ${indice + 1}`),
      arquivo,
      ...(item.versao && { versao: item.versao })
    };
  });

  paginas = novaLista;
  paginasOriginais = novaLista.map(p => ({ ...p }));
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

  const versao = pagina.versao
    ? `?v=${encodeURIComponent(pagina.versao)}`
    : "";

  return (
    `https://raw.githubusercontent.com/` +
    `${CONFIG.dono}/${CONFIG.repositorio}/${CONFIG.branch}/` +
    `${CONFIG.pasta}/${encodeURIComponent(pagina.arquivo)}${versao}`
  );
}

/* =========================================
   RENDERIZAR PÁGINAS
========================================= */

function renderizarPaginas() {
  limparURLsTemporarias();
  el.arquivosPublicados.replaceChildren();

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

    if (arquivosAlterados.has(pagina.arquivo)) {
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

    if (arquivosAlterados.has(pagina.arquivo)) {
      const etiqueta = document.createElement("span");
      etiqueta.className = "etiqueta-alterada";
      etiqueta.textContent = "ALTERADA";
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
    arrastar.setAttribute(
      "aria-label",
      `Mover ${pagina.nome}`
    );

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
   REORDENAÇÃO DESKTOP
========================================= */

let indiceArrastado = null;
let destinoArraste = null;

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
    return false;
  }

  const [pagina] = paginas.splice(origem, 1);
  paginas.splice(destino, 0, pagina);

  return true;
}

function limparDestaqueArraste() {
  el.arquivosPublicados
    .querySelectorAll(".pagina-item")
    .forEach(item => {
      item.classList.remove("em-arraste", "destino-arraste");
    });
}

el.arquivosPublicados.addEventListener("dragstart", evento => {
  const item = evento.target.closest(".pagina-item");

  if (!item || operacaoEmAndamento) {
    evento.preventDefault();
    return;
  }

  indiceArrastado = Number(item.dataset.index);
  destinoArraste = indiceArrastado;

  item.classList.add("em-arraste");

  if (evento.dataTransfer) {
    evento.dataTransfer.effectAllowed = "move";
    evento.dataTransfer.setData("text/plain", String(indiceArrastado));
  }
});

el.arquivosPublicados.addEventListener("dragover", evento => {
  if (indiceArrastado === null) return;

  evento.preventDefault();

  const item = evento.target.closest(".pagina-item");
  if (!item) return;

  const destino = Number(item.dataset.index);

  limparDestaqueArraste();
  item.classList.add("destino-arraste");

  destinoArraste = destino;
});

el.arquivosPublicados.addEventListener("drop", evento => {
  if (indiceArrastado === null) return;

  evento.preventDefault();

  const item = evento.target.closest(".pagina-item");

  if (item) {
    destinoArraste = Number(item.dataset.index);
  }

  finalizarArrasteDesktop();
});

el.arquivosPublicados.addEventListener("dragend", () => {
  finalizarArrasteDesktop();
});

function finalizarArrasteDesktop() {
  if (indiceArrastado !== null && destinoArraste !== null) {
    const mudou = moverPagina(indiceArrastado, destinoArraste);

    if (mudou) renderizarPaginas();
  }

  indiceArrastado = null;
  destinoArraste = null;

  limparDestaqueArraste();
  atualizarResumo();
}

/* =========================================
   REORDENAÇÃO MOBILE
========================================= */

let toqueOrigem = null;
let toqueDestino = null;

el.arquivosPublicados.addEventListener("pointerdown", evento => {
  const alca = evento.target.closest(".arrastar");

  if (!alca || operacaoEmAndamento) return;
  if (evento.pointerType === "mouse") return;

  const item = alca.closest(".pagina-item");
  if (!item) return;

  toqueOrigem = Number(item.dataset.index);
  toqueDestino = toqueOrigem;
});

document.addEventListener("pointermove", evento => {
  if (toqueOrigem === null) return;

  const elemento = document.elementFromPoint(
    evento.clientX,
    evento.clientY
  );

  const item = elemento?.closest(".pagina-item");
  if (!item) return;

  const destino = Number(item.dataset.index);

  limparDestaqueArraste();
  item.classList.add("destino-arraste");

  toqueDestino = destino;
});

document.addEventListener("pointerup", () => {
  if (toqueOrigem === null) return;

  const mudou = moverPagina(toqueOrigem, toqueDestino);

  toqueOrigem = null;
  toqueDestino = null;

  if (mudou) renderizarPaginas();

  limparDestaqueArraste();
  atualizarResumo();
});

document.addEventListener("pointercancel", () => {
  toqueOrigem = null;
  toqueDestino = null;
  limparDestaqueArraste();
});

/* =========================================
   COMPRESSÃO DE IMAGENS
========================================= */

function imagemValida(arquivo) {
  return Boolean(arquivo && EXTENSOES[arquivo.type]);
}

function gerarBlob(tela, tipo) {
  return new Promise((resolve, reject) => {
    tela.toBlob(blob => {
      if (!blob) {
        reject(new Error("Não foi possível processar a imagem."));
        return;
      }

      resolve(blob);
    }, tipo, QUALIDADE);
  });
}

async function comprimirImagem(arquivo) {
  if (!imagemValida(arquivo)) {
    throw new Error("Formato de imagem não suportado.");
  }

  let imagem;

  try {
    imagem = await createImageBitmap(arquivo);

    const escala = Math.min(1, LARGURA_MAXIMA / imagem.width);

    const tela = document.createElement("canvas");
    tela.width = Math.max(1, Math.round(imagem.width * escala));
    tela.height = Math.max(1, Math.round(imagem.height * escala));

    const contexto = tela.getContext("2d");

    if (!contexto) {
      throw new Error("Não foi possível criar a área de processamento.");
    }

    contexto.imageSmoothingEnabled = true;
    contexto.imageSmoothingQuality = "high";
    contexto.drawImage(imagem, 0, 0, tela.width, tela.height);

    let blob = await gerarBlob(tela, "image/webp");

    if (blob.type !== "image/webp") {
      contexto.globalCompositeOperation = "destination-over";
      contexto.fillStyle = "#fff";
      contexto.fillRect(0, 0, tela.width, tela.height);

      blob = await gerarBlob(tela, "image/jpeg");
    }

    if (blob.size >= arquivo.size) {
      return arquivo;
    }

    const base = arquivo.name.replace(/\.[^.]+$/, "");
    const extensao = EXTENSOES[blob.type];

    return new File(
      [blob],
      `${base}.${extensao}`,
      { type: blob.type }
    );

  } finally {
    if (imagem) imagem.close();
  }
}

function gerarNomeUnico(extensao, arquivoAtual = null) {
  const usados = new Set([
    ...paginas.map(p => p.arquivo.toLowerCase()),
    ...arquivosAlterados.keys().map
      ? []
      : []
  ]);

  if (arquivoAtual) usados.delete(arquivoAtual.toLowerCase());

  for (const nome of arquivosRemotos.keys()) {
    usados.add(nome.toLowerCase());
  }

  let numero = proximoNumeroArquivo();

  while (true) {
    const nome = `pagina-${String(numero).padStart(2, "0")}.${extensao}`;

    if (!usados.has(nome.toLowerCase())) {
      return nome;
    }

    numero++;
  }
}

/*
  Substitui o arquivo da página e mantém o nome antigo
  fora da lista atual. A exclusão remota será feita
  somente depois de atualizar cardapio.json.
*/
function definirImagem(pagina, arquivo) {
  const nomeAntigo = pagina.arquivo;
  const arquivoAnterior = arquivosAlterados.get(nomeAntigo);

  if (arquivoAnterior) {
    arquivosAlterados.delete(nomeAntigo);

    imagensSelecionadas = imagensSelecionadas.filter(
      item => item !== arquivoAnterior
    );
  }

  const extensao = EXTENSOES[arquivo.type];

  const nomeBase = nomeAntigo.replace(/\.[^.]+$/, "");
  const nomeMesmoFormato = `${nomeBase}.${extensao}`;

  const conflito = paginas.some(
    outra =>
      outra !== pagina &&
      outra.arquivo.toLowerCase() === nomeMesmoFormato.toLowerCase()
  );

  pagina.arquivo = conflito
    ? gerarNomeUnico(extensao, nomeAntigo)
    : nomeMesmoFormato;

  pagina.versao = Date.now();

  arquivosAlterados.set(pagina.arquivo, arquivo);
}

/* =========================================
   NÚMERO DE ARQUIVO
========================================= */

function proximoNumeroArquivo() {
  const numeros = [];

  const coletar = nome => {
    const resultado = nome.match(/^pagina-(\d+)\.(?:png|webp|jpg|jpeg)$/i);

    if (resultado) {
      numeros.push(Number(resultado[1]));
    }
  };

  arquivosRemotos.forEach((_, nome) => coletar(nome));
  paginas.forEach(pagina => coletar(pagina.arquivo));

  arquivosAlterados.forEach((_, nome) => coletar(nome));

  return (numeros.length ? Math.max(...numeros) : 0) + 1;
}

/* =========================================
   OTIMIZAR IMAGENS PUBLICADAS
========================================= */

async function otimizarPublicadas() {
  if (operacaoEmAndamento) return;

  if (!token) {
    mostrarStatus(
      el.statusPublicacao,
      "Conecte-se ao GitHub antes de otimizar as imagens.",
      "aviso"
    );
    return;
  }

  const pendentes = paginas.filter(pagina =>
    /\.png$/i.test(pagina.arquivo) &&
    !arquivosAlterados.has(pagina.arquivo)
  );

  if (!pendentes.length) {
    mostrarStatus(
      el.statusPublicacao,
      "Não há imagens PNG publicadas para otimizar.",
      "aviso"
    );
    return;
  }

  if (!iniciarOperacao("otimizacao")) return;

  let antes = 0;
  let depois = 0;
  let falhas = 0;
  let otimizadas = 0;

  try {
    for (const [indice, pagina] of pendentes.entries()) {
      mostrarStatus(
        el.statusPublicacao,
        `Otimizando ${indice + 1} de ${pendentes.length}...`,
        "aviso"
      );

      try {
        const resposta = await fetch(obterImagem(pagina), {
          cache: "no-store"
        });

        if (!resposta.ok) {
          throw new Error(`Erro HTTP ${resposta.status}`);
        }

        const original = new File(
          [await resposta.blob()],
          pagina.arquivo,
          { type: "image/png" }
        );

        const menor = await comprimirImagem(original);

        if (menor === original) continue;

        antes += original.size;
        depois += menor.size;
        otimizadas++;

        definirImagem(pagina, menor);

      } catch (erro) {
        console.error(`Falha ao otimizar ${pagina.arquivo}:`, erro);
        falhas++;
      }
    }

    renderizarPaginas();

    if (!otimizadas) {
      mostrarStatus(
        el.statusPublicacao,
        falhas
          ? `Não foi possível otimizar ${falhas} imagem(ns).`
          : "As imagens já estão otimizadas ou não ficaram menores.",
        falhas ? "erro" : "sucesso"
      );

      return;
    }

    mostrarStatus(
      el.statusPublicacao,
      `Otimização concluída: ${formatarTamanho(antes)} para ${formatarTamanho(depois)}. ` +
      `${falhas ? `${falhas} imagem(ns) não puderam ser processadas. ` : ""}` +
      "Clique em publicar para enviar as alterações.",
      falhas ? "aviso" : "sucesso"
    );

  } finally {
    finalizarOperacao();
    atualizarResumo();
  }
}

$("otimizar").addEventListener("click", otimizarPublicadas);

/* =========================================
   SUBSTITUIR UMA PÁGINA
========================================= */

function selecionarSubstituicao(indice) {
  if (operacaoEmAndamento) return;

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

    if (arquivo.size > TAMANHO_MAXIMO) {
      mostrarStatus(
        el.statusPublicacao,
        "A imagem ultrapassa o limite de 100 MB.",
        "erro"
      );
      return;
    }

    try {
      const comprimida = await comprimirImagem(arquivo);

      definirImagem(pagina, comprimida);

      mostrarStatus(
        el.statusPublicacao,
        `${pagina.arquivo} será substituída. Publique para confirmar.`,
        "sucesso"
      );

      renderizarPaginas();
      renderizarSelecionadas();

    } catch (erro) {
      console.error(erro);

      mostrarStatus(
        el.statusPublicacao,
        `Não foi possível processar a imagem: ${erro.message}`,
        "erro"
      );
    }
  });

  seletor.click();
}

/* =========================================
   EXCLUIR UMA PÁGINA
========================================= */

function excluirPagina(indice) {
  if (operacaoEmAndamento) return;

  const pagina = paginas[indice];
  if (!pagina) return;

  const confirmar = confirm(
    `Deseja remover "${pagina.nome}" do cardápio?\n\n` +
    "A exclusão será efetivada no GitHub depois de publicar as alterações."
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

el.imagens.addEventListener("change", async () => {
  if (operacaoEmAndamento) return;

  const arquivos = Array.from(el.imagens.files || []);

  if (!arquivos.length) return;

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

  const muitoGrandes = arquivos.filter(
    arquivo => arquivo.size > TAMANHO_MAXIMO
  );

  if (muitoGrandes.length) {
    mostrarStatus(
      el.statusPublicacao,
      `Arquivo acima de 100 MB: ${muitoGrandes[0].name}.`,
      "erro"
    );

    el.imagens.value = "";
    return;
  }

  if (!iniciarOperacao("compressao")) return;

  const comprimidas = [];

  try {
    mostrarStatus(
      el.statusPublicacao,
      "Comprimindo imagens...",
      "aviso"
    );

    for (const [indice, arquivo] of arquivos.entries()) {
      mostrarStatus(
        el.statusPublicacao,
        `Processando imagem ${indice + 1} de ${arquivos.length}...`,
        "aviso"
      );

      comprimidas.push(await comprimirImagem(arquivo));
    }

  } catch (erro) {
    console.error(erro);

    mostrarStatus(
      el.statusPublicacao,
      `Não foi possível processar as imagens: ${erro.message}`,
      "erro"
    );

    el.imagens.value = "";
    return;

  } finally {
    finalizarOperacao();
  }

  comprimidas.forEach(arquivo => {
    if (arquivo.size > TAMANHO_MAXIMO) {
      mostrarStatus(
        el.statusPublicacao,
        `${arquivo.name} ultrapassa o limite de 100 MB.`,
        "erro"
      );
      return;
    }

    const extensao = EXTENSOES[arquivo.type];
    const nome = gerarNomeUnico(extensao);

    paginas.push({
      nome: `Cardápio - Página ${paginas.length + 1}`,
      arquivo: nome
    });

    arquivosAlterados.set(nome, arquivo);
    imagensSelecionadas.push(arquivo);
  });

  el.imagens.value = "";

  renderizarPaginas();
  renderizarSelecionadas();
  atualizarResumo();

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
      if (operacaoEmAndamento) return;

      const pagina = paginas.find(p =>
        arquivosAlterados.get(p.arquivo) === arquivo
      );

      if (pagina) {
        excluirPagina(paginas.indexOf(pagina));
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
  if (operacaoEmAndamento) return;

  if (!temAlteracoes()) {
    mostrarStatus(
      el.statusPublicacao,
      "Não existem alterações para publicar.",
      "aviso"
    );
    return;
  }

  if (!iniciarOperacao("publicacao")) return;

  let jsonPublicado = false;

  try {
    await garantirConexao();

    const nomesAtuais = new Set(paginas.map(p => p.arquivo));

    const removidas = paginasOriginais
      .filter(pagina => !nomesAtuais.has(pagina.arquivo))
      .map(pagina => pagina.arquivo);

    const arquivosParaRemover = new Set([
      ...removidas,
      ...arquivosPendentesExclusao
    ]);

    /*
      Só enviar arquivos locais que ainda estejam
      sendo utilizados por alguma página atual.
    */
    const arquivosParaEnviar = [...arquivosAlterados.entries()]
      .filter(([nome]) => nomesAtuais.has(nome));

    const precisaAtualizarJSON = temAlteracoesLocais();

    const totalOperacoes =
      arquivosParaEnviar.length +
      (precisaAtualizarJSON ? 1 : 0) +
      arquivosParaRemover.size;

    let operacao = 0;

    if (totalOperacoes === 0) {
      mostrarStatus(
        el.statusPublicacao,
        "Não existem operações pendentes.",
        "aviso"
      );
      return;
    }

    /*
      ETAPA 1: enviar imagens novas ou substituídas.
      O JSON ainda não foi alterado neste momento.
    */
    for (const [nome, arquivo] of arquivosParaEnviar) {
      operacao++;

      atualizarProgresso(
        Math.round((operacao / totalOperacoes) * 95),
        `Enviando imagem ${nome}...`
      );

      const base64 = await arquivoParaBase64(arquivo);

      const caminho = `${CONFIG.pasta}/${nome}`;
      const existente = await consultarCaminho(caminho);

      await salvarCaminho(
        caminho,
        base64,
        `Atualizando imagem ${nome}`,
        existente?.sha || null
      );
    }

    /*
      ETAPA 2: atualizar cardapio.json.
      Só depois desta etapa os arquivos antigos
      poderão ser excluídos.
    */
    if (precisaAtualizarJSON) {
      operacao++;

      atualizarProgresso(
        Math.round((operacao / totalOperacoes) * 95),
        "Atualizando a ordem e os dados do cardápio..."
      );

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

      jsonPublicado = true;

      /*
        A versão publicada passa a ser a nova base.
        Mesmo se uma exclusão falhar, não repetimos
        o envio das imagens nem a atualização do JSON.
      */
      paginasOriginais = paginas.map(p => ({ ...p }));

      arquivosAlterados.clear();
      imagensSelecionadas = [];

      removidas.forEach(nome => arquivosPendentesExclusao.add(nome));
    }

    /*
      ETAPA 3: excluir arquivos que já não são
      referenciados pelo JSON publicado.
    */
    const falhasExclusao = [];

    for (const nome of arquivosParaRemover) {
      operacao++;

      atualizarProgresso(
        Math.round((operacao / totalOperacoes) * 95),
        `Removendo imagem antiga ${nome}...`
      );

      try {
        await excluirArquivoRemoto(nome);
        arquivosPendentesExclusao.delete(nome);

      } catch (erro) {
        console.error(`Falha ao remover ${nome}:`, erro);
        arquivosPendentesExclusao.add(nome);
        falhasExclusao.push(nome);
      }
    }

    atualizarProgresso(100, "Publicação concluída!");

    /*
      Se o JSON já foi publicado, não desfazemos
      as alterações locais por falha na listagem remota.
    */
    try {
      await carregarListaRemota();
    } catch (erro) {
      console.warn("Não foi possível atualizar a lista remota:", erro);
    }

    renderizarPaginas();
    renderizarSelecionadas();
    atualizarResumo();

    if (falhasExclusao.length) {
      mostrarStatus(
        el.statusPublicacao,
        `Cardápio atualizado. Não foi possível excluir: ${falhasExclusao.join(", ")}. Tente publicar novamente para repetir a limpeza.`,
        "aviso"
      );

    } else {
      mostrarStatus(
        el.statusPublicacao,
        "Cardápio publicado com sucesso! As alterações foram enviadas ao GitHub.",
        "sucesso"
      );
    }

    setTimeout(esconderProgresso, 2500);

  } catch (erro) {
    console.error("Erro na publicação:", erro);

    const detalhe = mensagemErroGitHub(erro);

    mostrarStatus(
      el.statusPublicacao,
      jsonPublicado
        ? `O cardápio já foi atualizado, mas houve uma falha na etapa final: ${detalhe}`
        : `Erro na publicação: ${detalhe}`,
      "erro"
    );

    esconderProgresso();

  } finally {
    finalizarOperacao();
    atualizarResumo();
  }
}

el.publicar.addEventListener("click", publicarCardapio);

/* =========================================
   DESCARTAR ALTERAÇÕES
========================================= */

function descartarAlteracoes() {
  if (operacaoEmAndamento || !temAlteracoesLocais()) return;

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
    el.notificacaoTitulo.value.trim() ||
    "Título da notificação";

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

    let notificacao;

    try {
      notificacao = JSON.parse(base64ParaTexto(dados.content));
    } catch {
      throw new Error("O notificacao.json possui conteúdo inválido.");
    }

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
      `Erro ao carregar notificação: ${mensagemErroGitHub(erro)}`,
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
  if (operacaoEmAndamento) return;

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

  if (titulo.length > 150 || mensagem.length > 1000) {
    mostrarStatus(
      el.statusNotificacao,
      "O título ou a mensagem ultrapassou o limite permitido.",
      "erro"
    );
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

  if (validade) {
    const data = new Date(`${validade}T00:00:00`);

    if (
      Number.isNaN(data.getTime()) ||
      data.toISOString().slice(0, 10) !== validade
    ) {
      mostrarStatus(
        el.statusNotificacao,
        "Informe uma data de validade existente.",
        "erro"
      );
      return;
    }
  }

  if (!iniciarOperacao("notificacao")) return;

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

    const resultado = await salvarCaminho(
      CONFIG.arquivoNotificacao,
      textoParaBase64(JSON.stringify(notificacao, null, 2)),
      "Atualizando notificação do cardápio",
      existente?.sha || null
    );

    notificacaoOriginal = {
      sha: resultado.content?.sha || null,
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
      `Não foi possível salvar: ${mensagemErroGitHub(erro)}`,
      "erro"
    );

  } finally {
    finalizarOperacao();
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
  if (operacaoEmAndamento) return;

  const confirmar = confirm(
    "Deseja remover definitivamente a notificação publicada?\n\n" +
    "Ela deixará de aparecer no cardápio."
  );

  if (!confirmar) return;

  if (!iniciarOperacao("notificacao")) return;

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
      `Não foi possível remover: ${mensagemErroGitHub(erro)}`,
      "erro"
    );

  } finally {
    finalizarOperacao();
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

    let configuracao;

    try {
      configuracao = JSON.parse(base64ParaTexto(dados.content));
    } catch {
      throw new Error("O manutencao.json possui conteúdo inválido.");
    }

    el.manutencaoAtiva.checked = configuracao.ativo === true;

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
      `Erro ao consultar manutenção: ${mensagemErroGitHub(erro)}`,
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
  if (operacaoEmAndamento) return;

  if (!iniciarOperacao("manutencao")) return;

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
      textoParaBase64(JSON.stringify(configuracao, null, 2)),
      configuracao.ativo
        ? "Ativando modo de manutenção"
        : "Desativando modo de manutenção",
      existente?.sha || null
    );

    mostrarStatus(
      el.statusManutencao,
      configuracao.ativo
        ? "Modo de manutenção ativado com sucesso!"
        : "Modo de manutenção desativado. O cardápio estará disponível novamente.",
      "sucesso"
    );

  } catch (erro) {
    console.error("Erro ao salvar manutenção:", erro);

    mostrarStatus(
      el.statusManutencao,
      `Não foi possível salvar: ${mensagemErroGitHub(erro)}`,
      "erro"
    );

  } finally {
    finalizarOperacao();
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
  if (operacaoEmAndamento) return;

  if (!token) {
    throw new Error("Conecte-se ao GitHub primeiro.");
  }

  if (temAlteracoesLocais()) {
    const confirmar = confirm(
      "Existem alterações ainda não publicadas.\n\n" +
      "Atualizar agora descartará essas alterações e carregará a versão do GitHub.\n\n" +
      "Deseja continuar?"
    );

    if (!confirmar) return;
  }

  if (!iniciarOperacao("carregamento")) return;

  try {
    mostrarStatus(
      el.statusPublicacao,
      "Atualizando informações do GitHub...",
      "aviso"
    );

    await carregarDados();
    await carregarListaRemota();

    arquivosAlterados.clear();
    imagensSelecionadas = [];

    await carregarNotificacaoAdmin();
    await carregarManutencaoAdmin();

    renderizarPaginas();
    renderizarSelecionadas();
    atualizarResumo();

    mostrarStatus(
      el.statusPublicacao,
      "Lista atualizada com sucesso.",
      "sucesso"
    );

  } finally {
    finalizarOperacao();
  }
}

el.atualizarLista.addEventListener("click", async () => {
  try {
    await carregarPainel();
  } catch (erro) {
    mostrarStatus(
      el.statusPublicacao,
      `Erro ao atualizar: ${mensagemErroGitHub(erro)}`,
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

  const tokenDigitado = el.token.value.trim();

  token = tokenDigitado || sessionStorage.getItem(STORAGE_TOKEN) || "";

  if (!token) {
    throw new Error("Cole seu token do GitHub.");
  }

  mostrarStatus(
    el.statusConexao,
    "Verificando acesso ao repositório...",
    "aviso"
  );

  await testarConexao();

  try {
    sessionStorage.setItem(STORAGE_TOKEN, token);
  } catch {
    throw new Error(
      "O navegador não permitiu salvar o token nesta sessão. Verifique as configurações de privacidade."
    );
  }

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

  if (operacaoEmAndamento) return;

  if (!iniciarOperacao("carregamento")) return;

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
      `Erro de conexão: ${mensagemErroGitHub(erro)}`,
      "erro"
    );

  } finally {
    finalizarOperacao();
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
  if (operacaoEmAndamento) return;

  if (temAlteracoesLocais()) {
    const confirmar = confirm(
      "Você tem alterações não publicadas. Deseja realmente desconectar?"
    );

    if (!confirmar) return;
  }

  try {
    sessionStorage.removeItem(STORAGE_TOKEN);
  } catch {
    // O navegador pode bloquear o armazenamento.
  }

  token = "";

  paginas = [];
  paginasOriginais = [];

  arquivosAlterados.clear();
  imagensSelecionadas = [];
  arquivosRemotos.clear();

  arquivosPendentesExclusao.clear();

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
    if (!iniciarOperacao("carregamento")) return;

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
        `Reconecte ao GitHub: ${mensagemErroGitHub(erro)}`,
        "aviso"
      );

    } finally {
      finalizarOperacao();
    }
  })();
}
