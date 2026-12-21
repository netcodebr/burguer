
"use strict";

/* =========================================
   CONFIGURAÇÃO FIXA DO REPOSITÓRIO
========================================= */

const CONFIG = Object.freeze({
  dono: "netcodebr",
  repositorio: "burguer",
  branch: "main",
  pasta: "cardapio",
  arquivoCardapio: "cardapio.json"
});

const API = `https://api.github.com/repos/${CONFIG.dono}/${CONFIG.repositorio}/contents`;

const STORAGE_TOKEN = "chaves_burguer_github_token";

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
  publicar: $("publicar"),
  statusPublicacao: $("statusPublicacao"),
  areaProgresso: $("areaProgresso"),
  barraProgresso: $("barraProgresso"),
  textoProgresso: $("textoProgresso"),
  atualizarLista: $("atualizarLista"),
  arquivosPublicados: $("arquivosPublicados")
};

let token = sessionStorage.getItem(STORAGE_TOKEN) || "";
let imagensSelecionadas = [];
let publicando = false;

/* =========================================
   CAMINHOS
   TODOS OS ARQUIVOS FICAM EM cardapio/
========================================= */

function caminhoArquivo(nome) {
  return `${CONFIG.pasta}/${nome}`;
}

function caminhoCodificado(nome) {
  return caminhoArquivo(nome)
    .split("/")
    .map(parte => encodeURIComponent(parte))
    .join("/");
}

function urlArquivo(nome) {
  return `${API}/${caminhoCodificado(nome)}?ref=${encodeURIComponent(CONFIG.branch)}`;
}

function urlPasta() {
  return `${API}/${encodeURIComponent(CONFIG.pasta)}?ref=${encodeURIComponent(CONFIG.branch)}`;
}

function urlRaiz() {
  return `${API}?ref=${encodeURIComponent(CONFIG.branch)}`;
}

/* =========================================
   INTERFACE
========================================= */

function mostrarStatus(elemento, mensagem, tipo = "") {
  elemento.textContent = mensagem;
  elemento.className = `status ${tipo}`;
}

function progresso(valor, mensagem) {
  el.areaProgresso.hidden = false;
  el.barraProgresso.style.width = `${valor}%`;
  el.textoProgresso.textContent = mensagem;
}

function finalizarProgresso() {
  el.areaProgresso.hidden = true;
  el.barraProgresso.style.width = "0%";
}

function bloquearPublicacao(valor) {
  publicando = valor;
  el.publicar.disabled = valor;
  el.publicar.textContent = valor
    ? "Publicando..."
    : "Publicar cardápio";
}

/* =========================================
   API DO GITHUB
========================================= */

async function requisicaoGitHub(url, opcoes = {}) {
  if (!token) {
    throw new Error("Informe seu token do GitHub.");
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

/* =========================================
   CONSULTAR ARQUIVO
========================================= */

async function consultarArquivo(nome) {
  try {
    return await requisicaoGitHub(urlArquivo(nome));
  } catch (erro) {
    if (erro.status === 404) {
      return null;
    }

    throw erro;
  }
}

/* =========================================
   VALIDAR CONEXÃO E DESTINO
========================================= */

async function testarConexao() {
  // Confirma que o repositório existe.
  await requisicaoGitHub(urlRaiz());

  // Confirma que a pasta cardapio existe.
  const pasta = await requisicaoGitHub(urlPasta());

  if (!Array.isArray(pasta)) {
    throw new Error("A pasta cardapio não foi encontrada.");
  }

  return true;
}

async function garantirConexao() {
  token = el.token.value.trim() ||
    sessionStorage.getItem(STORAGE_TOKEN) ||
    "";

  if (!token) {
    throw new Error("Cole seu token do GitHub.");
  }

  mostrarStatus(
    el.statusConexao,
    "Verificando repositório e pasta cardapio...",
    "aviso"
  );

  await testarConexao();

  sessionStorage.setItem(STORAGE_TOKEN, token);

  mostrarStatus(
    el.statusConexao,
    "Conectado! Destino confirmado: burguer/cardapio/",
    "sucesso"
  );
}

/* =========================================
   FORMULÁRIO DE CONEXÃO
========================================= */

el.formToken.addEventListener("submit", async evento => {
  evento.preventDefault();

  try {
    token = el.token.value.trim();
    await garantirConexao();
    await carregarArquivosPublicados();
  } catch (erro) {
    mostrarStatus(
      el.statusConexao,
      `Erro de conexão: ${erro.message}`,
      "erro"
    );
  }
});

el.mostrarToken.addEventListener("click", () => {
  const visivel = el.token.type === "text";

  el.token.type = visivel ? "password" : "text";
  el.mostrarToken.textContent = visivel ? "Mostrar" : "Ocultar";
});

el.sair.addEventListener("click", () => {
  sessionStorage.removeItem(STORAGE_TOKEN);
  token = "";
  el.token.value = "";

  mostrarStatus(
    el.statusConexao,
    "Desconectado do GitHub.",
    "aviso"
  );

  el.arquivosPublicados.innerHTML =
    '<p class="vazio">Conecte-se para consultar os arquivos.</p>';
});

/* =========================================
   SELEÇÃO DE IMAGENS
========================================= */

el.imagens.addEventListener("change", () => {
  const arquivos = Array.from(el.imagens.files || []);

  const invalidos = arquivos.filter(arquivo =>
    arquivo.type !== "image/png" &&
    !arquivo.name.toLowerCase().endsWith(".png")
  );

  if (invalidos.length) {
    mostrarStatus(
      el.statusPublicacao,
      "Selecione somente imagens PNG.",
      "erro"
    );

    el.imagens.value = "";
    imagensSelecionadas = [];
    renderizarSelecionadas();
    return;
  }

  imagensSelecionadas = arquivos;
  renderizarSelecionadas();

  mostrarStatus(
    el.statusPublicacao,
    `${arquivos.length} imagem(ns) selecionada(s).`,
    "sucesso"
  );
});

function formatarTamanho(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderizarSelecionadas() {
  el.listaSelecionadas.replaceChildren();

  if (!imagensSelecionadas.length) {
    el.listaSelecionadas.innerHTML =
      '<p class="vazio">Nenhuma imagem selecionada.</p>';
    return;
  }

  imagensSelecionadas.forEach((arquivo, indice) => {
    const item = document.createElement("div");
    item.className = "item-arquivo";

    const informacoes = document.createElement("div");
    const nome = document.createElement("strong");
    const tamanho = document.createElement("small");

    nome.textContent = arquivo.name;
    tamanho.textContent = formatarTamanho(arquivo.size);

    informacoes.append(nome, tamanho);

    const remover = document.createElement("button");
    remover.type = "button";
    remover.textContent = "Remover";
    remover.className = "botao-olho";

    remover.addEventListener("click", () => {
      imagensSelecionadas.splice(indice, 1);
      renderizarSelecionadas();
    });

    item.append(informacoes, remover);
    el.listaSelecionadas.appendChild(item);
  });
}

/* =========================================
   CONVERSÃO PARA BASE64
========================================= */

function arquivoParaBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();

    leitor.onload = () => {
      const base64 = String(leitor.result).split(",")[1];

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

function textoParaBase64(texto) {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";

  bytes.forEach(byte => {
    binario += String.fromCharCode(byte);
  });

  return btoa(binario);
}

/* =========================================
   SALVAR ARQUIVO
   SEMPRE EM cardapio/NOME
========================================= */

async function salvarArquivo(nome, conteudo, mensagem, sha = null) {
  const corpo = {
    message: mensagem,
    content: conteudo,
    branch: CONFIG.branch
  };

  if (sha) {
    corpo.sha = sha;
  }

  // Segurança: não permite caminhos fora da pasta cardapio.
  if (
    nome.includes("/") ||
    nome.includes("\\") ||
    nome === "." ||
    nome === ".."
  ) {
    throw new Error("Nome de arquivo inválido.");
  }

  const destino = urlArquivo(nome).split("?")[0];

  console.log("DESTINO DO UPLOAD:", destino);

  return requisicaoGitHub(destino, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(corpo)
  });
}

/* =========================================
   LISTAR IMAGENS EM cardapio/
========================================= */

async function listarImagens() {
  const arquivos = await requisicaoGitHub(urlPasta());

  return arquivos.filter(item =>
    item.type === "file" &&
    /^pagina-\d{2,}\.png$/i.test(item.name)
  );
}

/* =========================================
   EXCLUIR IMAGENS ANTIGAS EM cardapio/
========================================= */

async function excluirArquivo(arquivo) {
  if (!/^pagina-\d{2,}\.png$/i.test(arquivo.name)) {
    return;
  }

  const destino = urlArquivo(arquivo.name).split("?")[0];

  await requisicaoGitHub(destino, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message: `Removendo imagem antiga ${arquivo.name}`,
      sha: arquivo.sha,
      branch: CONFIG.branch
    })
  });
}

/* =========================================
   PUBLICAR CARDÁPIO
========================================= */

async function publicarCardapio() {
  if (publicando) return;

  if (!imagensSelecionadas.length) {
    mostrarStatus(
      el.statusPublicacao,
      "Selecione pelo menos uma imagem PNG.",
      "erro"
    );
    return;
  }

  bloquearPublicacao(true);

  try {
    await garantirConexao();

    const arquivosAntigos = await listarImagens();
    const novosArquivos = [];
    const quantidade = imagensSelecionadas.length;

    for (let i = 0; i < quantidade; i++) {
      const arquivo = imagensSelecionadas[i];

      if (arquivo.size > 100 * 1024 * 1024) {
        throw new Error(
          `${arquivo.name} ultrapassa o limite de 100 MB.`
        );
      }

      const numero = String(i + 1).padStart(2, "0");
      const nomeArquivo = `pagina-${numero}.png`;

      progresso(
        Math.round((i / (quantidade + 1)) * 85),
        `Enviando ${nomeArquivo} (${i + 1} de ${quantidade})...`
      );

      const base64 = await arquivoParaBase64(arquivo);
      const existente = await consultarArquivo(nomeArquivo);

      await salvarArquivo(
        nomeArquivo,
        base64,
        `Publicando ${nomeArquivo}`,
        existente?.sha || null
      );

      novosArquivos.push({
        nome: `Cardápio - Página ${i + 1}`,
        arquivo: nomeArquivo
      });
    }

    progresso(90, "Atualizando cardapio.json...");

    const json = JSON.stringify(novosArquivos, null, 2);
    const base64JSON = textoParaBase64(json);

    const jsonExistente = await consultarArquivo(
      CONFIG.arquivoCardapio
    );

    await salvarArquivo(
      CONFIG.arquivoCardapio,
      base64JSON,
      "Atualizando cardápio",
      jsonExistente?.sha || null
    );

    progresso(95, "Removendo imagens antigas...");

    const nomesNovos = new Set(
      novosArquivos.map(item => item.arquivo)
    );

    for (const arquivo of arquivosAntigos) {
      if (!nomesNovos.has(arquivo.name)) {
        await excluirArquivo(arquivo);
      }
    }

    progresso(100, "Publicação concluída!");

    mostrarStatus(
      el.statusPublicacao,
      `Sucesso! ${quantidade} página(s) publicadas em burguer/cardapio/.`,
      "sucesso"
    );

    imagensSelecionadas = [];
    el.imagens.value = "";
    renderizarSelecionadas();

    await carregarArquivosPublicados();

    setTimeout(finalizarProgresso, 1800);

  } catch (erro) {
    console.error("Erro na publicação:", erro);

    let mensagem = erro.message;

    if (erro.status === 401) {
      mensagem = "Token inválido ou expirado.";
    } else if (erro.status === 403) {
      mensagem = "Sem permissão. Confira Contents: Read and write.";
    } else if (erro.status === 404) {
      mensagem = "A pasta cardapio ou o repositório não foi encontrado.";
    } else if (erro.status === 409) {
      mensagem = "Conflito no GitHub. Atualize e tente novamente.";
    }

    mostrarStatus(
      el.statusPublicacao,
      `Erro na publicação: ${mensagem}`,
      "erro"
    );

    finalizarProgresso();

  } finally {
    bloquearPublicacao(false);
  }
}

el.publicar.addEventListener("click", publicarCardapio);

/* =========================================
   LISTAR ARQUIVOS PUBLICADOS
========================================= */

async function carregarArquivosPublicados() {
  try {
    if (!token) {
      throw new Error("Conecte-se ao GitHub primeiro.");
    }

    const arquivos = await listarImagens();

    el.arquivosPublicados.replaceChildren();

    if (!arquivos.length) {
      el.arquivosPublicados.innerHTML =
        '<p class="vazio">Nenhuma imagem publicada em cardapio/.</p>';
      return;
    }

    arquivos.sort((a, b) => a.name.localeCompare(b.name));

    arquivos.forEach(arquivo => {
      const item = document.createElement("div");
      item.className = "item-arquivo";

      const informacoes = document.createElement("div");
      const nome = document.createElement("strong");
      const tamanho = document.createElement("small");

      nome.textContent = arquivo.name;
      tamanho.textContent = formatarTamanho(arquivo.size || 0);

      informacoes.append(nome, tamanho);
      item.appendChild(informacoes);

      el.arquivosPublicados.appendChild(item);
    });

  } catch (erro) {
    mostrarStatus(
      el.statusConexao,
      `Erro ao listar arquivos: ${erro.message}`,
      "erro"
    );
  }
}

el.atualizarLista.addEventListener(
  "click",
  carregarArquivosPublicados
);

/* =========================================
   INICIALIZAÇÃO
========================================= */

renderizarSelecionadas();

if (token) {
  el.token.value = token;

  garantirConexao()
    .then(carregarArquivosPublicados)
    .catch(erro => {
      mostrarStatus(
        el.statusConexao,
        `Reconecte ao GitHub: ${erro.message}`,
        "aviso"
      );
    });
}
