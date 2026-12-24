
"use strict";

const CONFIG_INFO = Object.freeze({
  dono: "netcodebr",
  repositorio: "burguer",
  branch: "main",
  arquivo: "cardapio/informacoes.json"
});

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

const formulario = $info("formInformacoes");
const botaoSalvar = $info("salvarInformacoes");
const botaoRecarregar = $info("recarregarInformacoes");
const statusInfo = $info("statusInformacoes");

let salvandoInfo = false;
let carregandoInfo = false;

function status(mensagem, tipo = "") {
  statusInfo.textContent = mensagem;
  statusInfo.className = `status ${tipo}`;
}

function obterToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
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

  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function textoParaBase64Info(texto) {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";

  for (const byte of bytes) {
    binario += String.fromCharCode(byte);
  }

  return btoa(binario);
}

function mensagemErroGitHub(erro) {
  if (erro.status === 401) {
    return "Token inválido ou expirado. Volte ao painel e conecte novamente.";
  }

  if (erro.status === 403) {
    if (erro.rateLimit) {
      return "Limite de requisições do GitHub atingido. Aguarde um pouco e tente novamente.";
    }

    return "O GitHub recusou a operação. Confira as permissões Contents do token.";
  }

  if (erro.status === 404) {
    return "Repositório, branch ou arquivo não encontrado. Confira as configurações.";
  }

  if (erro.status === 409 || erro.status === 422) {
    return "O GitHub identificou um conflito. Recarregue os dados e tente novamente.";
  }

  if (erro.status === 429) {
    return "Muitas requisições. Aguarde antes de tentar novamente.";
  }

  if (!navigator.onLine) {
    return "Sem conexão com a internet. Verifique sua conexão.";
  }

  return erro.message || "Ocorreu um erro inesperado.";
}

async function requisicaoInfo(url, opcoes = {}) {
  const token = obterToken();

  if (!token) {
    throw new Error(
      "Você ainda não está conectado. Volte ao painel principal e conecte ao GitHub."
    );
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
      try {
        sessionStorage.removeItem(TOKEN_KEY);
      } catch {
        // O navegador pode bloquear o armazenamento.
      }
    }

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
    if (erro.status === 404) {
      return null;
    }

    throw erro;
  }
}

function preencherInformacoes(dados = {}) {
  camposInfo.instagram.value =
    typeof dados.instagram === "string" ? dados.instagram : "";

  camposInfo.whatsapp.value =
    typeof dados.whatsapp === "string" ? dados.whatsapp : "";

  camposInfo.dias.value =
    typeof dados.dias === "string" ? dados.dias : "";

  camposInfo.horario.value =
    typeof dados.horario === "string" ? dados.horario : "";

  camposInfo.endereco.value =
    typeof dados.endereco === "string" ? dados.endereco : "";
}

function bloquearBotoes(valor) {
  botaoSalvar.disabled = valor;
  botaoRecarregar.disabled = valor;
}

async function carregarInformacoes() {
  if (carregandoInfo || salvandoInfo) {
    return;
  }

  carregandoInfo = true;
  bloquearBotoes(true);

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
      throw new Error("O arquivo informacoes.json não contém dados válidos.");
    }

    let informacoes;

    try {
      informacoes = JSON.parse(base64ParaTextoInfo(dados.content));
    } catch {
      throw new Error(
        "O arquivo informacoes.json está com conteúdo inválido. Corrija o JSON no repositório."
      );
    }

    if (
      !informacoes ||
      typeof informacoes !== "object" ||
      Array.isArray(informacoes)
    ) {
      throw new Error("A estrutura de informacoes.json é inválida.");
    }

    preencherInformacoes(informacoes);

    status("Informações carregadas com sucesso.", "sucesso");

  } catch (erro) {
    console.error("Erro ao carregar informações:", erro);

    status(
      `Não foi possível carregar: ${mensagemErroGitHub(erro)}`,
      "erro"
    );

  } finally {
    carregandoInfo = false;
    bloquearBotoes(false);
  }
}

function validarInstagram(valor) {
  if (!valor) return true;

  const texto = valor.trim();

  // Aceita nome de usuário ou URL do Instagram.
  if (/^@?[a-zA-Z0-9._]{1,30}$/.test(texto)) {
    return true;
  }

  try {
    const url = new URL(texto);

    const host = url.hostname.toLowerCase().replace(/^www\./, "");

    return (
      ["instagram.com", "m.instagram.com"].includes(host) &&
      url.protocol === "https:" &&
      url.pathname.length > 1
    );
  } catch {
    return false;
  }
}

function obterInformacoesFormulario() {
  const instagram = camposInfo.instagram.value.trim();
  const whatsapp = camposInfo.whatsapp.value.replace(/\D/g, "");
  const dias = camposInfo.dias.value.trim();
  const horario = camposInfo.horario.value.trim();
  const endereco = camposInfo.endereco.value.trim();

  if (!validarInstagram(instagram)) {
    camposInfo.instagram.focus();
    throw new Error(
      "Confira o Instagram. Digite um usuário válido ou um link do Instagram."
    );
  }

  if (whatsapp && (whatsapp.length < 12 || whatsapp.length > 15)) {
    camposInfo.whatsapp.focus();
    throw new Error(
      "Confira o WhatsApp. Informe o número com código do país e DDD."
    );
  }

  if (dias.length > 150) {
    camposInfo.dias.focus();
    throw new Error("O campo de dias ultrapassou o limite permitido.");
  }

  if (horario.length > 100) {
    camposInfo.horario.focus();
    throw new Error("O campo de horário ultrapassou o limite permitido.");
  }

  if (endereco.length > 300) {
    camposInfo.endereco.focus();
    throw new Error("O endereço ultrapassou o limite permitido.");
  }

  return {
    instagram,
    whatsapp,
    dias,
    horario,
    endereco
  };
}

async function salvarInformacoes(evento) {
  evento?.preventDefault();

  if (salvandoInfo || carregandoInfo) {
    return;
  }

  let informacoes;

  try {
    informacoes = obterInformacoesFormulario();
  } catch (erro) {
    status(erro.message, "erro");
    return;
  }

  if (!obterToken()) {
    status(
      "Você ainda não está conectado. Volte ao painel principal e conecte ao GitHub.",
      "erro"
    );
    return;
  }

  salvandoInfo = true;
  bloquearBotoes(true);

  try {
    status("Verificando arquivo e conexão com o GitHub...", "aviso");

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
    console.error("Erro ao salvar informações:", erro);

    status(
      `Erro ao salvar: ${mensagemErroGitHub(erro)}`,
      "erro"
    );

  } finally {
    salvandoInfo = false;
    bloquearBotoes(false);
  }
}

formulario.addEventListener("submit", salvarInformacoes);
botaoRecarregar.addEventListener("click", carregarInformacoes);

carregarInformacoes();
