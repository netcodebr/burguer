
"use strict";

const CONFIG_INFO = {
  dono: "netcodebr",
  repositorio: "burguer",
  branch: "main",
  arquivo: "cardapio/informacoes.json"
};

const TOKEN_KEY = "chaves_burguer_github_token";

const API_INFO =
  `https://api.github.com/repos/${CONFIG_INFO.dono}/${CONFIG_INFO.repositorio}/contents`;

const $info = id => document.getElementById(id);

const camposInfo = {
  instagram: $info("instagram"),
  whatsapp: $info("whatsapp"),
  dias: $info("dias"),
  horario: $info("horario"),
  endereco: $info("endereco")
};

const botaoSalvar = $info("salvarInformacoes");
const botaoRecarregar = $info("recarregarInformacoes");
const statusInfo = $info("statusInformacoes");

let tokenInfo = sessionStorage.getItem(TOKEN_KEY) || "";
let salvandoInfo = false;

function status(mensagem, tipo = "") {
  statusInfo.textContent = mensagem;
  statusInfo.className = `status ${tipo}`;
}

function codificarCaminhoInfo(caminho) {
  return caminho
    .split("/")
    .map(parte => encodeURIComponent(parte))
    .join("/");
}

function base64ParaTextoInfo(base64) {
  const binario = atob(base64.replace(/\s/g, ""));

  const bytes = Uint8Array.from(
    binario,
    caractere => caractere.charCodeAt(0)
  );

  return new TextDecoder().decode(bytes);
}

function textoParaBase64Info(texto) {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";

  bytes.forEach(byte => {
    binario += String.fromCharCode(byte);
  });

  return btoa(binario);
}

async function requisicaoInfo(url, opcoes = {}) {
  tokenInfo = sessionStorage.getItem(TOKEN_KEY) || "";

  if (!tokenInfo) {
    throw new Error(
      "Você ainda não está conectado. Volte ao painel principal e conecte ao GitHub."
    );
  }

  const resposta = await fetch(url, {
    ...opcoes,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${tokenInfo}`,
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

async function consultarInformacoes() {
  const caminho = codificarCaminhoInfo(CONFIG_INFO.arquivo);

  try {
    return await requisicaoInfo(
      `${API_INFO}/${caminho}?ref=${encodeURIComponent(CONFIG_INFO.branch)}`
    );
  } catch (erro) {
    if (erro.status === 404) return null;
    throw erro;
  }
}

function preencherInformacoes(dados = {}) {
  camposInfo.instagram.value = dados.instagram || "";
  camposInfo.whatsapp.value = dados.whatsapp || "";
  camposInfo.dias.value = dados.dias || "";
  camposInfo.horario.value = dados.horario || "";
  camposInfo.endereco.value = dados.endereco || "";
}

async function carregarInformacoes() {
  botaoRecarregar.disabled = true;

  try {
    status("Carregando informações do GitHub...", "aviso");

    const dados = await consultarInformacoes();

    if (!dados) {
      preencherInformacoes();

      status(
        "Ainda não existem informações cadastradas. Preencha os campos e salve.",
        "aviso"
      );

      return;
    }

    if (dados.type !== "file" || !dados.content) {
      throw new Error("Não foi possível ler informacoes.json.");
    }

    const texto = base64ParaTextoInfo(dados.content);
    const informacoes = JSON.parse(texto);

    preencherInformacoes(informacoes);

    status("Informações carregadas com sucesso.", "sucesso");

  } catch (erro) {
    console.error(erro);

    status(
      `Não foi possível carregar: ${erro.message}`,
      "erro"
    );

  } finally {
    botaoRecarregar.disabled = false;
  }
}

function obterInformacoesFormulario() {
  const instagram = camposInfo.instagram.value.trim();
  const whatsapp = camposInfo.whatsapp.value.replace(/\D/g, "");

  if (instagram) {
    const perfil = instagram.replace(/^@/, "");

    if (
      !/^https?:\/\//i.test(instagram) &&
      !/^[a-zA-Z0-9._]+$/.test(perfil)
    ) {
      throw new Error("Confira o nome ou link do Instagram.");
    }
  }

  if (whatsapp && (whatsapp.length < 12 || whatsapp.length > 15)) {
    throw new Error(
      "Confira o WhatsApp. Informe o número com código do país e DDD."
    );
  }

  return {
    instagram,
    whatsapp,
    dias: camposInfo.dias.value.trim(),
    horario: camposInfo.horario.value.trim(),
    endereco: camposInfo.endereco.value.trim()
  };
}

async function salvarInformacoes() {
  if (salvandoInfo) return;

  let informacoes;

  try {
    informacoes = obterInformacoesFormulario();
  } catch (erro) {
    status(erro.message, "erro");
    return;
  }

  salvandoInfo = true;
  botaoSalvar.disabled = true;
  botaoRecarregar.disabled = true;

  try {
    status("Verificando conexão com o GitHub...", "aviso");

    const existente = await consultarInformacoes();

    const corpo = {
      message: "Atualizando informações do estabelecimento",
      content: textoParaBase64Info(
        JSON.stringify(informacoes, null, 2)
      ),
      branch: CONFIG_INFO.branch
    };

    if (existente?.sha) {
      corpo.sha = existente.sha;
    }

    const caminho = codificarCaminhoInfo(CONFIG_INFO.arquivo);

    await requisicaoInfo(`${API_INFO}/${caminho}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(corpo)
    });

    status(
      "Informações salvas e publicadas no GitHub com sucesso!",
      "sucesso"
    );

  } catch (erro) {
    console.error(erro);

    let mensagem = erro.message;

    if (erro.status === 401) {
      mensagem = "Token inválido ou expirado. Reconecte ao GitHub.";
    } else if (erro.status === 403) {
      mensagem = "Sem permissão para editar os arquivos do repositório.";
    } else if (erro.status === 404) {
      mensagem = "Repositório ou arquivo não encontrado.";
    } else if (erro.status === 409 || erro.status === 422) {
      mensagem = "O GitHub identificou um conflito. Recarregue e tente novamente.";
    }

    status(`Erro ao salvar: ${mensagem}`, "erro");

  } finally {
    salvandoInfo = false;
    botaoSalvar.disabled = false;
    botaoRecarregar.disabled = false;
  }
}

botaoSalvar.addEventListener("click", salvarInformacoes);
botaoRecarregar.addEventListener("click", carregarInformacoes);

carregarInformacoes();
