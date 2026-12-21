
"use strict";

/* =========================================
   CONFIGURAÇÃO
========================================= */

const CONFIG = {
  dono: "netcodebr",
  repositorio: "burguer",
  branch: "main",
  pasta: "cardapio",
  arquivoCardapio: "cardapio.json"
};

const API = `https://api.github.com/repos/${CONFIG.dono}/${CONFIG.repositorio}/contents`;
const STORAGE_TOKEN = "chaves_burguer_github_token";

const $ = id => document.getElementById(id);

const elementos = {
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
   INTERFACE
========================================= */

function mostrarStatus(elemento, mensagem, tipo = "") {
  if (!elemento) return;

  elemento.textContent = mensagem;
  elemento.className = `status ${tipo}`;
}

function progresso(valor, mensagem) {
  elementos.areaProgresso.hidden = false;
  elementos.barraProgresso.style.width = `${valor}%`;
  elementos.textoProgresso.textContent = mensagem;
}

function finalizarProgresso() {
  elementos.areaProgresso.hidden = true;
  elementos.barraProgresso.style.width = "0%";
}

function bloquearPublicacao(bloquear) {
  publicando = bloquear;
  elementos.publicar.disabled = bloquear;
  elementos.publicar.textContent = bloquear
    ? "Publicando..."
    : "Publicar cardápio";
}

/* =========================================
   CAMINHOS DO REPOSITÓRIO
========================================= */

function caminhoGitHub(nome) {
  return `${CONFIG.pasta}/${nome}`;
}

function urlArquivo(nome) {
  const caminho = caminhoGitHub(nome)
    .split("/")
    .map(encodeURIComponent)
    .join("/");

  return `${API}/${caminho}?ref=${encodeURIComponent(CONFIG.branch)}`;
}

function urlPasta() {
  return `${API}/${encodeURIComponent(CONFIG.pasta)}?ref=${encodeURIComponent(CONFIG.branch)}`;
}

/* =========================================
   API GITHUB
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

async function testarConexao() {
  const arquivos = await requisicaoGitHub(urlPasta());

  if (!Array.isArray(arquivos)) {
    throw new Error("A pasta cardapio não foi encontrada.");
  }

  return true;
}

/* =========================================
   CONEXÃO
========================================= */

async function garantirConexao() {
  token = elementos.token.value.trim() ||
    sessionStorage.getItem(STORAGE_TOKEN) ||
    "";

  if (!token) {
    throw new Error("Cole seu token do GitHub.");
  }

  mostrarStatus(
    elementos.statusConexao,
    "Verificando conexão...",
    "aviso"
  );

  await testarConexao();

  sessionStorage.setItem(STORAGE_TOKEN, token);

  mostrarStatus(
    elementos.statusConexao,
    "Conectado ao GitHub com sucesso!",
    "sucesso"
  );
}

elementos.formToken.addEventListener("submit", async evento => {
  evento.preventDefault();

  try {
    await garantirConexao();
    await carregarArquivosPublicados();
  } catch (erro) {
    mostrarStatus(
      elementos.statusConexao,
      `Erro de conexão: ${erro.message}`,
      "erro"
    );
  }
});

elementos.mostrarToken.addEventListener("click", () => {
  const visivel = elementos.token.type === "text";

  elementos.token.type = visivel ? "password" : "text";
  elementos.mostrarToken.textContent = visivel ? "Mostrar" : "Ocultar";
});

elementos.sair.addEventListener("click", () => {
  sessionStorage.removeItem(STORAGE_TOKEN);
  token = "";
  elementos.token.value = "";

  mostrarStatus(
    elementos.statusConexao,
    "Desconectado do GitHub.",
    "aviso"
  );

  elementos.arquivosPublicados.innerHTML =
    '<p class="vazio">Conecte-se para consultar os arquivos.</p>';
});

/* =========================================
   SELEÇÃO DE IMAGENS
========================================= */

elementos.imagens.addEventListener("change", () => {
  const arquivos = Array.from(elementos.imagens.files || []);

  if (arquivos.some(arquivo =>
    arquivo.type !== "image/png" &&
    !arquivo.name.toLowerCase().endsWith(".png")
  )) {
    mostrarStatus(
      elementos.statusPublicacao,
      "Selecione somente imagens PNG.",
      "erro"
    );

    elementos.imagens.value = "";
    imagensSelecionadas = [];
    renderizarSelecionadas();
    return;
  }

  imagensSelecionadas = arquivos;
  renderizarSelecionadas();

  mostrarStatus(
    elementos.statusPublicacao,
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
  elementos.listaSelecionadas.replaceChildren();

  if (!imagensSelecionadas.length) {
    elementos.listaSelecionadas.innerHTML =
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
    remover.className = "botao-olho";
    remover.textContent = "Remover";

    remover.addEventListener("click", () => {
      imagensSelecionadas.splice(indice, 1);
      renderizarSelecionadas();
    });

    item.append(informacoes, remover);
    elementos.listaSelecionadas.appendChild(item);
  });
}

/* =========================================
   CONVERSÃO DE ARQUIVOS
========================================= */

function arquivoParaBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();

    leitor.onload = () => {
      const base64 = String(leitor.result).split(",")[1];

      if (!base64) {
        reject(new Error(`Falha ao ler ${arquivo.name}.`));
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
   SALVAR ARQUIVOS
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

  const caminho = caminhoGitHub(nome)
    .split("/")
    .map(encodeURIComponent)
    .join("/");

  return requisicaoGitHub(`${API}/${caminho}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(corpo)
  });
}

/* =========================================
   LISTAGEM E EXCLUSÃO
========================================= */

async function listarImagens() {
  const arquivos = await requisicaoGitHub(urlPasta());

  return arquivos.filter(item =>
    item.type === "file" &&
    /^pagina-\d{2,}\.png$/i.test(item.name)
  );
}

async function excluirArquivo(arquivo) {
  if (!/^pagina-\d{2,}\.png$/i.test(arquivo.name)) {
    return;
  }

  const caminho = caminhoGitHub(arquivo.name)
    .split("/")
    .map(encodeURIComponent)
    .join("/");

  await requisicaoGitHub(`${API}/${caminho}`, {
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
   PUBLICAÇÃO
========================================= */

async function publicarCardapio() {
  if (publicando) return;

  if (!imagensSelecionadas.length) {
    mostrarStatus(
      elementos.statusPublicacao,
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

    progresso(95, "Removendo páginas antigas...");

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
      elementos.statusPublicacao,
      "Cardápio publicado com sucesso dentro da pasta cardapio!",
      "sucesso"
    );

    imagensSelecionadas = [];
    elementos.imagens.value = "";
    renderizarSelecionadas();

    await carregarArquivosPublicados();

    setTimeout(finalizarProgresso, 1800);

  } catch (erro) {
    console.error("Erro ao publicar:", erro);

    let mensagem = erro.message;

    if (erro.status === 401) {
      mensagem = "Token inválido ou expirado.";
    } else if (erro.status === 403) {
      mensagem = "Sem permissão. Confira Contents: Read and write.";
    } else if (erro.status === 404) {
      mensagem = "A pasta cardapio, o repositório ou a branch não foi encontrada.";
    } else if (erro.status === 409) {
      mensagem = "Conflito de atualização. Atualize e tente novamente.";
    }

    mostrarStatus(
      elementos.statusPublicacao,
      `Erro na publicação: ${mensagem}`,
      "erro"
    );

    finalizarProgresso();

  } finally {
    bloquearPublicacao(false);
  }
}

elementos.publicar.addEventListener("click", publicarCardapio);

/* =========================================
   ARQUIVOS PUBLICADOS
========================================= */

async function carregarArquivosPublicados() {
  try {
    if (!token) {
      throw new Error("Conecte-se ao GitHub primeiro.");
    }

    const arquivos = await listarImagens();

    elementos.arquivosPublicados.replaceChildren();

    if (!arquivos.length) {
      elementos.arquivosPublicados.innerHTML =
        '<p class="vazio">Nenhuma imagem publicada ainda.</p>';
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

      elementos.arquivosPublicados.appendChild(item);
    });

  } catch (erro) {
    mostrarStatus(
      elementos.statusConexao,
      `Erro ao listar arquivos: ${erro.message}`,
      "erro"
    );
  }
}

elementos.atualizarLista.addEventListener(
  "click",
  carregarArquivosPublicados
);

/* =========================================
   INICIALIZAÇÃO
========================================= */

renderizarSelecionadas();

if (token) {
  elementos.token.value = token;

  garantirConexao()
    .then(carregarArquivosPublicados)
    .catch(erro => {
      mostrarStatus(
        elementos.statusConexao,
        `Reconecte ao GitHub: ${erro.message}`,
        "aviso"
      );
    });
}
