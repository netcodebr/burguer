
"use strict";

/* =========================================
   CONFIGURAÇÃO DO REPOSITÓRIO
========================================= */

const CONFIG = Object.freeze({
  dono: "netcodebr",
  repositorio: "burguer",
  branch: "main",
  pasta: "cardapio/img",
  arquivoCardapio: "cardapio/cardapio.json"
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
  publicar: $("publicar"),
  statusPublicacao: $("statusPublicacao"),
  areaProgresso: $("areaProgresso"),
  barraProgresso: $("barraProgresso"),
  textoProgresso: $("textoProgresso"),
  atualizarLista: $("atualizarLista"),
  arquivosPublicados: $("arquivosPublicados")
};

/* =========================================
   ESTADO
========================================= */

let token = sessionStorage.getItem(STORAGE_TOKEN) || "";
let imagensSelecionadas = [];
let publicando = false;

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

function urlPasta() {
  return urlConteudo(CONFIG.pasta);
}

function urlArquivo(nome) {
  return `${API}/${codificarCaminho(`${CONFIG.pasta}/${nome}`)}`;
}

/* =========================================
   INTERFACE
========================================= */

function mostrarStatus(elemento, mensagem, tipo = "") {
  if (!elemento) return;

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
   CONSULTAR CAMINHOS
========================================= */

async function consultarCaminho(caminho) {
  try {
    return await requisicaoGitHub(urlConteudo(caminho));
  } catch (erro) {
    if (erro.status === 404) return null;
    throw erro;
  }
}

async function consultarArquivo(nome) {
  return consultarCaminho(`${CONFIG.pasta}/${nome}`);
}

async function consultarJSON() {
  return consultarCaminho(CONFIG.arquivoCardapio);
}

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

  token = el.token.value.trim() ||
    sessionStorage.getItem(STORAGE_TOKEN) ||
    "";

  if (!token) {
    throw new Error("Cole seu token do GitHub.");
  }

  mostrarStatus(
    el.statusConexao,
    "Verificando repositório...",
    "aviso"
  );

  await testarConexao();

  sessionStorage.setItem(STORAGE_TOKEN, token);

  mostrarStatus(
    el.statusConexao,
    `Conectado! Destino: ${CONFIG.dono}/${CONFIG.repositorio}/${CONFIG.pasta}/`,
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
  sessionStorage.removeItem(STORAGE_TOKEN);

  token = "";
  el.token.value = "";

  mostrarStatus(
    el.statusConexao,
    "Desconectado do GitHub.",
    "aviso"
  );

  el.arquivosPublicados.replaceChildren();

  const aviso = document.createElement("p");
  aviso.className = "vazio";
  aviso.textContent = "Conecte-se para consultar os arquivos.";

  el.arquivosPublicados.appendChild(aviso);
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

/* =========================================
   TAMANHO DOS ARQUIVOS
========================================= */

function formatarTamanho(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/* =========================================
   RENDERIZAR SELECIONADAS
========================================= */

function renderizarSelecionadas() {
  el.listaSelecionadas.replaceChildren();

  if (!imagensSelecionadas.length) {
    const vazio = document.createElement("p");
    vazio.className = "vazio";
    vazio.textContent = "Nenhuma imagem selecionada.";
    el.listaSelecionadas.appendChild(vazio);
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
   CONVERSÃO BASE64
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
   SALVAR ARQUIVO NO GITHUB
========================================= */

async function salvarCaminho(
  caminho,
  conteudo,
  mensagem,
  sha = null
) {
  const corpo = {
    message: mensagem,
    content: conteudo,
    branch: CONFIG.branch
  };

  if (sha) corpo.sha = sha;

  const destino = `${API}/${codificarCaminho(caminho)}`;

  return requisicaoGitHub(destino, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(corpo)
  });
}

async function salvarArquivo(nome, conteudo, mensagem, sha = null) {
  return salvarCaminho(
    `${CONFIG.pasta}/${nome}`,
    conteudo,
    mensagem,
    sha
  );
}

async function salvarJSON(conteudo, mensagem, sha = null) {
  return salvarCaminho(
    CONFIG.arquivoCardapio,
    conteudo,
    mensagem,
    sha
  );
}

/* =========================================
   LISTAR IMAGENS
========================================= */

async function listarImagens() {
  let arquivos;

  try {
    arquivos = await requisicaoGitHub(urlPasta());
  } catch (erro) {
    if (erro.status === 404) return [];
    throw erro;
  }

  if (!Array.isArray(arquivos)) return [];

  return arquivos.filter(item =>
    item.type === "file" &&
    /^pagina-\d{2,}\.png$/i.test(item.name)
  );
}

/* =========================================
   EXCLUIR IMAGENS ANTIGAS
========================================= */

async function excluirArquivo(arquivo) {
  if (!/^pagina-\d{2,}\.png$/i.test(arquivo.name)) return;

  await requisicaoGitHub(urlArquivo(arquivo.name), {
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
    const jsonExistente = await consultarJSON();

    await salvarJSON(
      base64JSON,
      "Atualizando cardápio",
      jsonExistente?.sha || null
    );

    progresso(95, "Removendo imagens antigas...");

    const nomesNovos = new Set(
      novosArquivos.map(item => item.arquivo)
    );

    const falhasExclusao = [];

    for (const arquivo of arquivosAntigos) {
      if (!nomesNovos.has(arquivo.name)) {
        try {
          await excluirArquivo(arquivo);
        } catch (erro) {
          console.error(
            `Erro ao excluir ${arquivo.name}:`,
            erro
          );

          falhasExclusao.push(arquivo.name);
        }
      }
    }

    progresso(100, "Publicação concluída!");

    if (falhasExclusao.length) {
      mostrarStatus(
        el.statusPublicacao,
        `Cardápio publicado! Não foi possível remover: ${falhasExclusao.join(", ")}.`,
        "aviso"
      );
    } else {
      mostrarStatus(
        el.statusPublicacao,
        `Sucesso! ${quantidade} página(s) publicadas em ${CONFIG.pasta}/. JSON atualizado em ${CONFIG.arquivoCardapio}.`,
        "sucesso"
      );
    }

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
      mensagem = "Repositório ou caminho não encontrado. Confira o acesso e o nome do repositório.";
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
      const vazio = document.createElement("p");
      vazio.className = "vazio";
      vazio.textContent = "Nenhuma imagem publicada em cardapio/img/.";
      el.arquivosPublicados.appendChild(vazio);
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
