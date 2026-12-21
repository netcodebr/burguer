
const CONFIG = {
  dono: "netcodebr",
  repositorio: "burguer",
  branch: "main",
  arquivoJson: "cardapio.json"
};

const API = `https://api.github.com/repos/${CONFIG.dono}/${CONFIG.repositorio}/contents`;

const elementos = {
  formToken: document.getElementById("formToken"),
  token: document.getElementById("token"),
  mostrarToken: document.getElementById("mostrarToken"),
  salvarToken: document.getElementById("salvarToken"),
  sair: document.getElementById("sair"),
  arquivos: document.getElementById("arquivos"),
  listaArquivos: document.getElementById("listaArquivos"),
  totalSelecionadas: document.getElementById("totalSelecionadas"),
  publicar: document.getElementById("publicar"),
  atualizarLista: document.getElementById("atualizarLista"),
  cardapioAtual: document.getElementById("cardapioAtual"),
  statusTexto: document.getElementById("statusTexto"),
  statusDetalhe: document.getElementById("statusDetalhe"),
  progressoContainer: document.getElementById("progressoContainer"),
  progressoBarra: document.getElementById("progressoBarra"),
  progressoPorcentagem: document.getElementById("progressoPorcentagem"),
  progressoTexto: document.getElementById("progressoTexto")
};

let token = sessionStorage.getItem("chaves_github_token") || "";
let arquivosSelecionados = [];

elementos.token.value = token;

// --------------------------------------------------
// STATUS E PROGRESSO
// --------------------------------------------------

function atualizarStatus(titulo, detalhe, tipo = "normal") {
  elementos.statusTexto.textContent = titulo;
  elementos.statusDetalhe.textContent = detalhe;

  const cores = {
    normal: "#fff",
    sucesso: "#4bc477",
    erro: "#e35b5b",
    aviso: "#f5a623"
  };

  elementos.statusTexto.style.color = cores[tipo] || cores.normal;
}

function atualizarProgresso(valor, texto = "") {
  const percentual = Math.max(0, Math.min(100, valor));

  elementos.progressoContainer.hidden = false;
  elementos.progressoBarra.style.width = `${percentual}%`;
  elementos.progressoPorcentagem.textContent = `${percentual}%`;
  elementos.progressoTexto.textContent = texto;
}

function esconderProgresso() {
  elementos.progressoContainer.hidden = true;
}

// --------------------------------------------------
// GITHUB
// --------------------------------------------------

function obterCabecalhos() {
  if (!token) {
    throw new Error("Informe seu token do GitHub.");
  }

  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
  };
}

async function requisicaoGitHub(url, opcoes = {}) {
  const resposta = await fetch(url, {
    ...opcoes,
    headers: {
      ...obterCabecalhos(),
      ...(opcoes.headers || {})
    }
  });

  if (!resposta.ok) {
    let mensagem = `Erro do GitHub: HTTP ${resposta.status}`;

    try {
      const dados = await resposta.json();
      if (dados.message) mensagem = dados.message;
    } catch (_) {
      // Mantém a mensagem padrão.
    }

    const erro = new Error(mensagem);
    erro.status = resposta.status;

    throw erro;
  }

  if (resposta.status === 204) {
    return null;
  }

  return resposta.json();
}

function urlArquivo(nome) {
  const caminhoSeguro = nome
    .split("/")
    .map(parte => encodeURIComponent(parte))
    .join("/");

  return `${API}/${caminhoSeguro}`;
}

// Verifica se o token realmente consegue acessar o repositório.
async function garantirConexao() {
  token = elementos.token.value.trim();

  if (!token) {
    throw new Error("Cole seu token do GitHub antes de continuar.");
  }

  atualizarStatus(
    "Verificando conexão...",
    "Validando o token e o acesso ao repositório."
  );

  await requisicaoGitHub(`${API}?ref=${CONFIG.branch}`);

  sessionStorage.setItem("chaves_github_token", token);

  atualizarStatus(
    "Conexão confirmada!",
    "Acesso ao repositório autorizado.",
    "sucesso"
  );
}

// Consulta um arquivo individual.
// O 404 significa arquivo inexistente, desde que a conexão
// com o repositório já tenha sido validada.
async function consultarArquivo(nome) {
  try {
    return await requisicaoGitHub(
      `${urlArquivo(nome)}?ref=${CONFIG.branch}`
    );
  } catch (erro) {
    if (erro.status === 404) {
      return null;
    }

    throw erro;
  }
}

// --------------------------------------------------
// LEITURA E GRAVAÇÃO DO JSON
// --------------------------------------------------

async function lerJsonPublicado() {
  const arquivo = await consultarArquivo(CONFIG.arquivoJson);

  if (!arquivo) {
    return [];
  }

  const conteudo = atob(
    arquivo.content.replace(/\n/g, "")
  );

  const bytes = Uint8Array.from(
    conteudo,
    caractere => caractere.charCodeAt(0)
  );

  const texto = new TextDecoder().decode(bytes);
  const dados = JSON.parse(texto);

  if (!Array.isArray(dados)) {
    throw new Error("O cardapio.json não contém uma lista válida.");
  }

  return dados;
}

async function salvarArquivo(nome, conteudoBase64, mensagem, sha = null) {
  const corpo = {
    message: mensagem,
    content: conteudoBase64,
    branch: CONFIG.branch
  };

  if (sha) {
    corpo.sha = sha;
  }

  return requisicaoGitHub(urlArquivo(nome), {
    method: "PUT",
    body: JSON.stringify(corpo)
  });
}

function converterArquivoBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();

    leitor.onload = () => {
      const resultado = leitor.result;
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

function textoParaBase64(texto) {
  const bytes = new TextEncoder().encode(texto);

  let binario = "";

  bytes.forEach(byte => {
    binario += String.fromCharCode(byte);
  });

  return btoa(binario);
}

// --------------------------------------------------
// SELEÇÃO DE IMAGENS
// --------------------------------------------------

function ordenarArquivos(lista) {
  return [...lista].sort((a, b) => {
    return a.name.localeCompare(b.name, "pt-BR", {
      numeric: true
    });
  });
}

function atualizarInterfaceArquivos() {
  elementos.listaArquivos.replaceChildren();

  elementos.totalSelecionadas.textContent =
    `${arquivosSelecionados.length} imagens`;

  elementos.publicar.disabled =
    arquivosSelecionados.length === 0;

  if (arquivosSelecionados.length === 0) {
    const vazio = document.createElement("p");
    vazio.className = "vazio";
    vazio.textContent = "Nenhuma imagem selecionada.";

    elementos.listaArquivos.appendChild(vazio);
    return;
  }

  arquivosSelecionados.forEach((arquivo, indice) => {
    const linha = document.createElement("div");
    linha.className = "arquivo-linha";

    const nome = document.createElement("span");
    nome.className = "arquivo-nome";
    nome.textContent = `${indice + 1}. ${arquivo.name}`;

    const remover = document.createElement("button");
    remover.type = "button";
    remover.className = "arquivo-remover";
    remover.textContent = "Remover";

    remover.addEventListener("click", () => {
      arquivosSelecionados.splice(indice, 1);
      atualizarInterfaceArquivos();
    });

    linha.append(nome, remover);

    elementos.listaArquivos.appendChild(linha);
  });
}

function adicionarArquivos(lista) {
  const novos = Array.from(lista);

  const invalidos = novos.filter(arquivo => {
    return arquivo.type !== "image/png" &&
      !arquivo.name.toLowerCase().endsWith(".png");
  });

  if (invalidos.length > 0) {
    atualizarStatus(
      "Arquivo não permitido",
      "Selecione somente imagens PNG.",
      "erro"
    );
  }

  const validos = novos.filter(arquivo => {
    return (
      arquivo.type === "image/png" ||
      arquivo.name.toLowerCase().endsWith(".png")
    );
  });

  const combinados = [...arquivosSelecionados, ...validos];
  const unicos = new Map();

  combinados.forEach(arquivo => {
    const chave = `${arquivo.name}-${arquivo.size}-${arquivo.lastModified}`;
    unicos.set(chave, arquivo);
  });

  arquivosSelecionados = ordenarArquivos([...unicos.values()]);

  atualizarInterfaceArquivos();
}

elementos.arquivos.addEventListener("change", evento => {
  adicionarArquivos(evento.target.files);
  evento.target.value = "";
});

// Arrastar e soltar imagens.
const areaUpload = document.querySelector(".area-upload");

areaUpload.addEventListener("dragover", evento => {
  evento.preventDefault();
  areaUpload.classList.add("arrastando");
});

areaUpload.addEventListener("dragleave", () => {
  areaUpload.classList.remove("arrastando");
});

areaUpload.addEventListener("drop", evento => {
  evento.preventDefault();
  areaUpload.classList.remove("arrastando");

  adicionarArquivos(evento.dataTransfer.files);
});

// --------------------------------------------------
// CONTROLES DO TOKEN
// --------------------------------------------------

elementos.formToken.addEventListener("submit", evento => {
  evento.preventDefault();
});

elementos.mostrarToken.addEventListener("click", () => {
  const visivel = elementos.token.type === "text";

  elementos.token.type = visivel ? "password" : "text";

  elementos.mostrarToken.textContent =
    visivel ? "Mostrar" : "Ocultar";
});

elementos.salvarToken.addEventListener("click", async () => {
  try {
    await garantirConexao();

    await carregarListaPublicada();

  } catch (erro) {
    atualizarStatus(
      "Falha na conexão",
      erro.message,
      "erro"
    );
  }
});

elementos.sair.addEventListener("click", () => {
  token = "";

  elementos.token.value = "";

  sessionStorage.removeItem("chaves_github_token");

  atualizarStatus(
    "Token removido",
    "Informe novamente seu token para publicar.",
    "normal"
  );
});

// --------------------------------------------------
// LISTAGEM DOS ARQUIVOS PUBLICADOS
// --------------------------------------------------

function nomeGerenciado(nome) {
  return /^pagina-\d{2,}\.png$/i.test(nome);
}

async function listarArquivosRaiz() {
  const resultado = await requisicaoGitHub(
    `${API}?ref=${CONFIG.branch}`
  );

  return resultado.filter(item => {
    return item.type === "file" && nomeGerenciado(item.name);
  });
}

async function carregarListaPublicada() {
  try {
    await garantirConexao();

    elementos.cardapioAtual.replaceChildren();

    const dados = await lerJsonPublicado();

    if (dados.length === 0) {
      const vazio = document.createElement("p");
      vazio.className = "vazio";
      vazio.textContent = "Nenhuma página cadastrada no cardápio.";

      elementos.cardapioAtual.appendChild(vazio);
      return;
    }

    dados.forEach((item, indice) => {
      const linha = document.createElement("div");
      linha.className = "publicado-linha";

      const nome = document.createElement("span");
      nome.textContent = `${indice + 1}. ${item.nome || item.arquivo}`;

      const arquivo = document.createElement("span");
      arquivo.className = "arquivo-nome";
      arquivo.textContent = item.arquivo;

      linha.append(nome, arquivo);

      elementos.cardapioAtual.appendChild(linha);
    });

  } catch (erro) {
    atualizarStatus(
      "Erro ao consultar cardápio",
      erro.message,
      "erro"
    );
  }
}

elementos.atualizarLista.addEventListener(
  "click",
  carregarListaPublicada
);

// --------------------------------------------------
// EXCLUSÃO DE IMAGENS ANTIGAS
// --------------------------------------------------

async function excluirArquivo(nome) {
  // Só permite excluir arquivos com o padrão gerenciado.
  if (!nomeGerenciado(nome)) {
    return;
  }

  const arquivo = await consultarArquivo(nome);

  if (!arquivo) {
    return;
  }

  await requisicaoGitHub(urlArquivo(nome), {
    method: "DELETE",
    body: JSON.stringify({
      message: `Remover imagem antiga ${nome}`,
      sha: arquivo.sha,
      branch: CONFIG.branch
    })
  });
}

// --------------------------------------------------
// PUBLICAÇÃO DO CARDÁPIO
// --------------------------------------------------

async function publicarCardapio() {
  if (arquivosSelecionados.length === 0) {
    atualizarStatus(
      "Nenhuma imagem selecionada",
      "Escolha pelo menos uma imagem PNG.",
      "aviso"
    );
    return;
  }

  const confirmado = confirm(
    `Publicar ${arquivosSelecionados.length} imagens?\n\n` +
    "O cardápio atual será substituído pelas imagens selecionadas."
  );

  if (!confirmado) {
    return;
  }

  elementos.publicar.disabled = true;
  elementos.atualizarLista.disabled = true;
  elementos.salvarToken.disabled = true;

  esconderProgresso();

  try {
    // Agora o token é lido e validado automaticamente.
    await garantirConexao();

    atualizarStatus(
      "Preparando publicação...",
      "Consultando as imagens atuais do repositório."
    );

    const antigos = await listarArquivosRaiz();
    const novosItens = [];

    for (
      let indice = 0;
      indice < arquivosSelecionados.length;
      indice++
    ) {
      const arquivo = arquivosSelecionados[indice];

      const numero = String(indice + 1).padStart(2, "0");
      const nome = `pagina-${numero}.png`;

      atualizarStatus(
        "Enviando imagens...",
        `Publicando ${arquivo.name} como ${nome}.`
      );

      const base64 = await converterArquivoBase64(arquivo);

      // Se o arquivo já existir, obtém o SHA para substituí-lo.
      // Se não existir, o 404 é tratado como arquivo novo.
      const existente = await consultarArquivo(nome);

      await salvarArquivo(
        nome,
        base64,
        `Atualizar imagem ${nome}`,
        existente?.sha || null
      );

      novosItens.push({
        nome: `Cardápio - Página ${indice + 1}`,
        arquivo: nome
      });

      const progresso = Math.round(
        ((indice + 1) / (arquivosSelecionados.length + 1)) * 90
      );

      atualizarProgresso(
        progresso,
        `${indice + 1} de ${arquivosSelecionados.length} imagens enviadas.`
      );
    }

    // Atualiza o JSON depois que todas as imagens foram enviadas.
    atualizarStatus(
      "Atualizando cardápio...",
      "Salvando a lista de imagens no cardapio.json."
    );

    const json = JSON.stringify(novosItens, null, 2);
    const base64Json = textoParaBase64(json);

    const jsonExistente = await consultarArquivo(
      CONFIG.arquivoJson
    );

    await salvarArquivo(
      CONFIG.arquivoJson,
      base64Json,
      "Atualizar cardápio do Chaves Burguer",
      jsonExistente?.sha || null
    );

    atualizarProgresso(
      95,
      "Cardápio atualizado. Removendo imagens antigas."
    );

    // Só apaga imagens antigas depois que o JSON foi salvo.
    const nomesNovos = new Set(
      novosItens.map(item => item.arquivo)
    );

    for (const antigo of antigos) {
      if (!nomesNovos.has(antigo.name)) {
        await excluirArquivo(antigo.name);
      }
    }

    atualizarProgresso(100, "Publicação concluída!");

    arquivosSelecionados = [];
    atualizarInterfaceArquivos();

    await carregarListaPublicada();

    atualizarStatus(
      "Cardápio publicado com sucesso!",
      "As alterações foram enviadas ao GitHub. O site pode levar alguns minutos para atualizar.",
      "sucesso"
    );

  } catch (erro) {
    console.error("Erro na publicação:", erro);

    atualizarStatus(
      "Falha na publicação",
      erro.message,
      "erro"
    );

  } finally {
    elementos.publicar.disabled =
      arquivosSelecionados.length === 0;

    elementos.atualizarLista.disabled = false;
    elementos.salvarToken.disabled = false;
  }
}

elementos.publicar.addEventListener(
  "click",
  publicarCardapio
);

// --------------------------------------------------
// INICIALIZAÇÃO
// --------------------------------------------------

atualizarInterfaceArquivos();

if (token) {
  atualizarStatus(
    "Token encontrado nesta sessão",
    "O painel verificará o acesso quando você consultar ou publicar o cardápio."
  );
} else {
  atualizarStatus(
    "Aguardando conexão",
    "Informe seu token do GitHub para começar."
  );
}
