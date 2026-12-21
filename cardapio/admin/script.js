
"use strict";

/* =========================================
   CONFIGURAÇÃO DO REPOSITÓRIO
========================================= */

const CONFIG = {
  dono: "netcodebr",
  repositorio: "burguer",
  branch: "main",
  arquivoCardapio: "cardapio.json"
};

const API = `https://api.github.com/repos/${CONFIG.dono}/${CONFIG.repositorio}/contents`;
const STORAGE_TOKEN = "chaves_burguer_github_token";

/* =========================================
   ELEMENTOS DA PÁGINA
========================================= */

const $ = (id) => document.getElementById(id);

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
   MENSAGENS E INTERFACE
========================================= */

function mostrarStatus(elemento, mensagem, tipo = "") {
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
   COMUNICAÇÃO COM A API DO GITHUB
========================================= */

async function requisicaoGitHub(url, opcoes = {}) {
  if (!token) {
    throw new Error("Informe e utilize seu token do GitHub.");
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
   CAMINHOS E CONSULTA DE ARQUIVOS
========================================= */

function urlArquivo(caminho) {
  const caminhoCodificado = caminho
    .split("/")
    .map(parte => encodeURIComponent(parte))
    .join("/");

  return `${API}/${caminhoCodificado}?ref=${encodeURIComponent(CONFIG.branch)}`;
}

async function consultarArquivo(caminho) {
  try {
    return await requisicaoGitHub(urlArquivo(caminho));
  } catch (erro) {
    if (erro.status === 404) {
      return null;
    }

    throw erro;
  }
}

/* =========================================
   CONEXÃO E VALIDAÇÃO DO TOKEN
========================================= */

async function testarConexao() {
  const resposta = await requisicaoGitHub(
    `${API}?ref=${encodeURIComponent(CONFIG.branch)}`
  );

  if (!Array.isArray(resposta)) {
    throw new Error("Não foi possível acessar a raiz do repositório.");
  }

  return true;
}

async function garantirConexao() {
  token = elementos.token.value.trim() ||
    sessionStorage.getItem(STORAGE_TOKEN) ||
    "";

  if (!token) {
    throw new Error("Cole seu token do GitHub antes de publicar.");
  }

  mostrarStatus(
    elementos.statusConexao,
    "Verificando acesso ao GitHub...",
    "aviso"
  );

  await testarConexao();

  sessionStorage.setItem(STORAGE_TOKEN, token);

  mostrarStatus(
    elementos.statusConexao,
    "Conectado ao GitHub com sucesso.",
    "sucesso"
  );

  return true;
}

elementos.formToken.addEventListener("submit", async (evento) => {
  evento.preventDefault();

  try {
    token = elementos.token.value.trim();

    if (!token) {
      throw new Error("Informe seu token do GitHub.");
    }

    await garantirConexao();

    await carregarArquivosPublicados();
  } catch (erro) {
    mostrarStatus(
      elementos.statusConexao,
      `Falha na conexão: ${erro.message}`,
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
    "Você foi desconectado.",
    "aviso"
  );

  elementos.arquivosPublicados.innerHTML =
    '<p class="vazio">Conecte-se para consultar os arquivos.</p>';
});

/* =========================================
   SELEÇÃO DAS IMAGENS
========================================= */

elementos.imagens.addEventListener("change", () => {
  const arquivos = Array.from(elementos.imagens.files || []);

  const invalidos = arquivos.filter(
    arquivo => arquivo.type !== "image/png" &&
      !arquivo.name.toLowerCase().endsWith(".png")
  );

  if (invalidos.length) {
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

function renderizarSelecionadas() {
  elementos.listaSelecionadas.innerHTML = "";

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

function formatarTamanho(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/* =========================================
   CONVERSÃO PARA BASE64
========================================= */

function arquivoParaBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();

    leitor.onload = () => {
      const resultado = leitor.result;
      const base64 = String(resultado).split(",")[1];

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
   GRAVAÇÃO DE ARQUIVOS NO GITHUB
========================================= */

async function salvarArquivo(caminho, conteudo, mensagem, sha = null) {
  const corpo = {
    message: mensagem,
    content: conteudo,
    branch: CONFIG.branch
  };

  if (sha) {
    corpo.sha = sha;
  }

  return requisicaoGitHub(
    `${API}/${caminho.split("/").map(encodeURIComponent).join("/")}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(corpo)
    }
  );
}

/* =========================================
   LISTAGEM E LIMPEZA DE IMAGENS ANTIGAS
========================================= */

async function listarArquivosRaiz() {
  const arquivos = await requisicaoGitHub(
    `${API}?ref=${encodeURIComponent(CONFIG.branch)}`
  );

  return arquivos.filter(item =>
    item.type === "file" &&
    /^pagina-\d{2,}\.png$/i.test(item.name)
  );
}

async function excluirArquivo(arquivo) {
  if (!/^pagina-\d{2,}\.png$/i.test(arquivo.name)) {
    return;
  }

  await requisicaoGitHub(
    `${API}/${encodeURIComponent(arquivo.name)}`,
    {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `Removendo imagem antiga ${arquivo.name}`,
        sha: arquivo.sha,
        branch: CONFIG.branch
      })
    }
  );
}

/* =========================================
   PUBLICAÇÃO DO CARDÁPIO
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

    const arquivosAntigos = await listarArquivosRaiz();

    const quantidade = imagensSelecionadas.length;
    const novosArquivos = [];

    for (let i = 0; i < quantidade; i++) {
      const arquivo = imagensSelecionadas[i];

      if (arquivo.size > 100 * 1024 * 1024) {
        throw new Error(
          `${arquivo.name} ultrapassa o limite de 100 MB do GitHub.`
        );
      }

      const numero = String(i + 1).padStart(2, "0");
      const nomeArquivo = `pagina-${numero}.png`;

      progresso(
        Math.round((i / (quantidade + 1)) * 85),
        `Enviando ${nomeArquivo} (${i + 1} de ${quantidade})...`
      );

      const base64 = await arquivoParaBase64(arquivo);

      // Um 404 significa que é um arquivo novo.
      // Não é necessário consultar SHA para arquivos inexistentes.
      const existente = await consultarArquivo(nomeArquivo);

      await salvarArquivo(
        nomeArquivo,
        base64,
        `Publicando imagem ${nomeArquivo}`,
        existente?.sha || null
      );

      novosArquivos.push({
        nome: `Cardápio - Página ${i + 1}`,
        arquivo: nomeArquivo
      });
    }

    progresso(90, "Atualizando cardapio.json...");

    const json = JSON.stringify(novosArquivos, null, 2);
    const conteudoJSON = textoParaBase64(json);

    const cardapioExistente = await consultarArquivo(
      CONFIG.arquivoCardapio
    );

    await salvarArquivo(
      CONFIG.arquivoCardapio,
      conteudoJSON,
      "Atualizando cardápio",
      cardapioExistente?.sha || null
    );

    progresso(95, "Removendo imagens antigas...");

    const nomesNovos = new Set(
      novosArquivos.map(item => item.arquivo)
    );

    const antigasParaExcluir = arquivosAntigos.filter(
      item => !nomesNovos.has(item.name)
    );

    for (const arquivo of antigasParaExcluir) {
      await excluirArquivo(arquivo);
    }

    progresso(100, "Publicação concluída!");

    mostrarStatus(
      elementos.statusPublicacao,
      "Cardápio publicado com sucesso! As imagens e o JSON foram atualizados no GitHub.",
      "sucesso"
    );

    imagensSelecionadas = [];
    elementos.imagens.value = "";
    renderizarSelecionadas();

    await carregarArquivosPublicados();

    setTimeout(finalizarProgresso, 1800);

  } catch (erro) {
    console.error("Erro ao publicar cardápio:", erro);

    let mensagem = erro.message;

    if (erro.status === 401) {
      mensagem = "Token inválido ou expirado. Gere um novo token.";
    } else if (erro.status === 403) {
      mensagem = "O GitHub negou o acesso. Confira as permissões Contents: Read and write.";
    } else if (erro.status === 404) {
      mensagem = "Repositório, branch ou arquivo não encontrado. Confira dono, repositório e branch.";
    } else if (erro.status === 409) {
      mensagem = "Conflito de atualização. Atualize o painel e tente novamente.";
    } else if (erro.status === 422) {
      mensagem = `O GitHub não aceitou a alteração: ${erro.message}`;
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

    const arquivos = await listarArquivosRaiz();

    elementos.arquivosPublicados.innerHTML = "";

    if (!arquivos.length) {
      elementos.arquivosPublicados.innerHTML =
        '<p class="vazio">Nenhuma imagem publicada ainda.</p>';
      return;
    }

    arquivos.sort((a, b) => a.name.localeCompare(b.name));

    arquivos.forEach(arquivo => {
      const item = document.createElement("div");
      item.className = "item-arquivo";

      const nome = document.createElement("strong");
      nome.textContent = arquivo.name;

      const tamanho = document.createElement("small");
      tamanho.textContent = formatarTamanho(arquivo.size || 0);

      const informacoes = document.createElement("div");
      informacoes.append(nome, tamanho);

      item.appendChild(informacoes);
      elementos.arquivosPublicados.appendChild(item);
    });

  } catch (erro) {
    mostrarStatus(
      elementos.statusConexao,
      `Não foi possível carregar os arquivos: ${erro.message}`,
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
