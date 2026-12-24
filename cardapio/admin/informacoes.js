
"use strict";

const {
  CONFIG,
  obterToken,
  base64ParaTexto,
  textoParaBase64,
  mensagemErroGitHub,
  consultarCaminho,
  salvarCaminho
} = window.GitHubAdmin;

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

  if (!obterToken()) {
    status(
      "Você ainda não está conectado. Volte ao painel principal e conecte ao GitHub.",
      "aviso"
    );
    return;
  }

  carregandoInfo = true;
  bloquearBotoes(true);

  try {
    status("Carregando informações do GitHub...", "aviso");

    const dados = await consultarCaminho(CONFIG.arquivoInformacoes);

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
      informacoes = JSON.parse(base64ParaTexto(dados.content));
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

    const existente = await consultarCaminho(CONFIG.arquivoInformacoes);

    await salvarCaminho(
      CONFIG.arquivoInformacoes,
      textoParaBase64(JSON.stringify(informacoes, null, 2)),
      "Atualizando informações do estabelecimento",
      existente?.sha || null
    );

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
