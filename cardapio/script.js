
"use strict";

const URL_CARDAPIO = "./cardapio.json";
const PASTA_IMAGENS = "./img/";
const URL_NOTIFICACAO = "./notificacao.json?v=3";
const URL_INFORMACOES = "./informacoes.json?v=1";
const URL_MANUTENCAO = "./manutencao.json?v=1";

const CHAVE_NOTIFICACAO = "chaves_burguer_notificacao_exibida";

function mostrarMensagem(texto) {
  const elemento = document.getElementById("mensagem");

  if (elemento) {
    elemento.textContent = texto;
  }
}

/* ==============================
   MODO DE MANUTENÇÃO
============================== */

async function verificarManutencao() {
  try {
    const resposta = await fetch(URL_MANUTENCAO, {
      cache: "no-store"
    });

    if (!resposta.ok) return false;

    const dados = await resposta.json();

    return dados?.ativo === true;

  } catch (erro) {
    console.warn(
      "Não foi possível consultar o modo de manutenção:",
      erro
    );

    // Se não conseguir consultar, mantém o cardápio disponível.
    return false;
  }
}

/* ==============================
   CARDÁPIO
============================== */

function criarCard(pagina, indice) {
  const card = document.createElement("article");
  card.className = "card-cardapio item-cardapio";

  const imagem = document.createElement("img");

  imagem.src = PASTA_IMAGENS + encodeURIComponent(pagina.arquivo);
  imagem.alt = pagina.nome || `Página ${indice + 1}`;
  imagem.loading = indice < 2 ? "eager" : "lazy";
  imagem.decoding = "async";

  imagem.onerror = function () {
    card.innerHTML = "";

    const erro = document.createElement("div");
    erro.className = "erro-imagem";
    erro.textContent = "Não foi possível carregar esta imagem.";

    card.appendChild(erro);
  };

  if (pagina.versao) {
    imagem.src += `?v=${encodeURIComponent(pagina.versao)}`;
  }

  // Toque na página para ampliar
  const ampliar = document.createElement("a");
  ampliar.href = imagem.src;
  ampliar.target = "_blank";
  ampliar.rel = "noopener";
  ampliar.setAttribute("aria-label", `Ampliar ${imagem.alt}`);
  ampliar.appendChild(imagem);
  card.appendChild(ampliar);

  if (pagina.nome) {
    const informacoes = document.createElement("div");
    informacoes.className = "item-info";

    const titulo = document.createElement("h3");
    titulo.textContent = pagina.nome;

    informacoes.appendChild(titulo);
    card.appendChild(informacoes);
  }

  return card;
}

async function carregarCardapio() {
  const area = document.getElementById("cardapio");

  if (!area) return;

  try {
    const resposta = await fetch(URL_CARDAPIO, {
      cache: "no-store"
    });

    if (!resposta.ok) {
      throw new Error("Não foi possível acessar o cardápio.");
    }

    const dados = await resposta.json();

    const paginas = Array.isArray(dados)
      ? dados
      : dados?.paginas;

    if (!Array.isArray(paginas)) {
      throw new Error("O arquivo do cardápio está inválido.");
    }

    area.innerHTML = "";

    const validas = paginas.filter(pagina =>
      pagina &&
      typeof pagina.arquivo === "string" &&
      pagina.arquivo.toLowerCase().endsWith(".png") &&
      /^[a-zA-Z0-9._-]+$/.test(pagina.arquivo)
    );

    if (!validas.length) {
      mostrarMensagem("Nosso cardápio está sendo atualizado.");
      return;
    }

    mostrarMensagem("");

    validas.forEach((pagina, indice) => {
      area.appendChild(criarCard(pagina, indice));
    });

  } catch (erro) {
    console.error("Erro ao carregar cardápio:", erro);

    mostrarMensagem(
      "Não foi possível carregar o cardápio. Tente novamente mais tarde."
    );
  }
}

/* ==============================
   ABERTO OU FECHADO
============================== */

const DIAS_SEMANA = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];

// Retorna true (aberto), false (fechado) ou null (texto não reconhecido)
function lojaAberta(dias, horario, agora = new Date()) {
  const limpar = texto => texto.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/-feira/g, "").trim();

  const horas = limpar(horario)
    .match(/^(?:das )?(\d{1,2})(?:[h:](\d{2})?)?\s*(?:as|a|-)\s*(\d{1,2})(?:[h:](\d{2})?)?$/);

  if (!horas) return null;

  let ativos;
  const textoDias = limpar(dias);

  if (textoDias === "todos os dias") {
    ativos = [0, 1, 2, 3, 4, 5, 6];
  } else {
    const faixa = textoDias.match(/^(?:de )?(\w+) (?:a|ate) (\w+)$/);
    if (!faixa) return null;

    const inicio = DIAS_SEMANA.indexOf(faixa[1]);
    const fim = DIAS_SEMANA.indexOf(faixa[2]);
    if (inicio < 0 || fim < 0) return null;

    const total = (fim - inicio + 7) % 7 + 1;
    ativos = Array.from({ length: total }, (_, i) => (inicio + i) % 7);
  }

  // Usa sempre o horário de São Paulo
  const local = new Date(agora.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const dia = local.getDay();
  const minuto = local.getHours() * 60 + local.getMinutes();
  const abre = Number(horas[1]) * 60 + Number(horas[2] || 0);
  const fecha = Number(horas[3]) * 60 + Number(horas[4] || 0);

  if (abre < fecha) {
    return ativos.includes(dia) && minuto >= abre && minuto < fecha;
  }

  // Passa da meia-noite: a madrugada pertence ao dia anterior
  return (ativos.includes(dia) && minuto >= abre) ||
    (ativos.includes((dia + 6) % 7) && minuto < fecha);
}

function atualizarStatusLoja(dias, horario) {
  const status = document.querySelector(".status-loja");
  const texto = document.getElementById("textoStatus");
  const aberta = lojaAberta(dias, horario);

  if (!status || !texto || aberta === null) return;

  texto.textContent = aberta ? "Aberto agora" : "Fechado agora";
  status.classList.toggle("fechada", !aberta);
}

/* ==============================
   INFORMAÇÕES DA LOJA
============================== */

function criarLinkInstagram(valor) {
  const texto = String(valor || "").trim();

  if (!texto) return "";

  let url;

  if (/^https?:\/\//i.test(texto)) {
    url = texto;
  } else {
    const usuario = texto.replace(/^@/, "");

    if (!/^[a-zA-Z0-9._]+$/.test(usuario)) {
      return "";
    }

    url = `https://www.instagram.com/${usuario}/`;
  }

  try {
    const endereco = new URL(url);

    if (
      endereco.protocol !== "https:" ||
      !["instagram.com", "www.instagram.com"].includes(endereco.hostname)
    ) {
      return "";
    }

    return endereco.href;
  } catch {
    return "";
  }
}

function criarLinkWhatsApp(valor) {
  const numero = String(valor || "").replace(/\D/g, "");

  if (numero.length < 12 || numero.length > 15) {
    return "";
  }

  return `https://wa.me/${numero}`;
}

function exibirElemento(id, visivel) {
  const elemento = document.getElementById(id);

  if (elemento) {
    elemento.hidden = !visivel;
  }
}

async function carregarInformacoesLoja() {
  const secao = document.getElementById("informacoesLoja");

  if (!secao) return;

  try {
    const resposta = await fetch(URL_INFORMACOES, {
      cache: "no-store"
    });

    if (!resposta.ok) {
      throw new Error("Não foi possível carregar as informações da loja.");
    }

    const dados = await resposta.json();

    const dias = String(dados.dias || "").trim();
    const horario = String(dados.horario || "").trim();
    const endereco = String(dados.endereco || "").trim();

    const instagram = criarLinkInstagram(dados.instagram);
    const whatsapp = criarLinkWhatsApp(dados.whatsapp);

    const diasElemento = document.getElementById("diasFuncionamento");
    const horarioElemento = document.getElementById("horarioFuncionamento");

    const linkInstagram = document.getElementById("linkInstagram");
    const linkWhatsApp = document.getElementById("linkWhatsApp");
    const linkMapa = document.getElementById("linkMapa");

    const enderecoElemento = document.getElementById("enderecoLoja");

    diasElemento.textContent = dias;
    horarioElemento.textContent = horario;

    exibirElemento("diasFuncionamento", Boolean(dias));
    exibirElemento("horarioFuncionamento", Boolean(horario));

    if (instagram) {
      linkInstagram.href = instagram;
      linkInstagram.hidden = false;
    } else {
      linkInstagram.hidden = true;
    }

    if (whatsapp) {
      linkWhatsApp.href = whatsapp;
      linkWhatsApp.hidden = false;
    } else {
      linkWhatsApp.hidden = true;
    }

    if (endereco) {
      enderecoElemento.textContent = endereco;

      linkMapa.href =
        "https://www.google.com/maps/search/?api=1&query=" +
        encodeURIComponent(endereco);

      linkMapa.hidden = false;
    } else {
      linkMapa.hidden = true;
    }

    const botaoPedir = document.getElementById("botaoPedir");

    if (botaoPedir && whatsapp) {
      botaoPedir.href = `${whatsapp}?text=${encodeURIComponent("Olá! Quero fazer um pedido.")}`;
      botaoPedir.hidden = false;
      document.body.classList.add("com-botao-pedir");
    }

    atualizarStatusLoja(dias, horario);
    setInterval(() => atualizarStatusLoja(dias, horario), 60000);

    const temFuncionamento = Boolean(dias || horario);
    const temContato = Boolean(instagram || whatsapp || endereco);

    exibirElemento("grupoFuncionamento", temFuncionamento);
    exibirElemento("grupoContato", temContato);

    secao.hidden = !temFuncionamento && !temContato;

  } catch (erro) {
    console.warn("Erro ao carregar informações da loja:", erro);
    secao.hidden = true;
  }
}

/* ==============================
   NOTIFICAÇÕES
============================== */

function dataLocalISO() {
  const agora = new Date();

  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

function criarIdentificadorNotificacao(dados) {
  const conteudo = JSON.stringify({
    titulo: String(dados.titulo || "").trim(),
    mensagem: String(dados.mensagem || "").trim(),
    validade: String(dados.validade || "").trim()
  });

  return conteudo;
}

function notificacaoJaExibida(identificador) {
  try {
    return localStorage.getItem(CHAVE_NOTIFICACAO) === identificador;
  } catch (erro) {
    console.warn("Não foi possível consultar o armazenamento.", erro);
    return false;
  }
}

function registrarNotificacaoExibida(identificador) {
  try {
    localStorage.setItem(CHAVE_NOTIFICACAO, identificador);
    return true;
  } catch (erro) {
    console.warn("Não foi possível registrar a notificação.", erro);
    return false;
  }
}

function fecharNotificacao() {
  const modal = document.getElementById("modalNotificacao");

  if (!modal) return;

  modal.hidden = true;
  modal.setAttribute("aria-hidden", "true");

  document.body.classList.remove("notificacao-aberta");

  document.removeEventListener("keydown", tratarTeclaEscape);
}

function tratarTeclaEscape(evento) {
  if (evento.key === "Escape") {
    fecharNotificacao();
  }
}

async function carregarNotificacao() {
  const modal = document.getElementById("modalNotificacao");
  const titulo = document.getElementById("notificacaoTituloPublico");
  const mensagem = document.getElementById("notificacaoMensagemPublica");
  const fechar = document.getElementById("fecharNotificacao");
  const confirmar = document.getElementById("confirmarNotificacao");

  if (!modal || !titulo || !mensagem || !fechar || !confirmar) {
    return;
  }

  try {
    const resposta = await fetch(URL_NOTIFICACAO, {
      cache: "no-store"
    });

    if (!resposta.ok) return;

    const dados = await resposta.json();

    if (!dados || dados.ativo !== true) {
      return;
    }

    const textoTitulo = String(dados.titulo || "").trim();
    const textoMensagem = String(dados.mensagem || "").trim();
    const validade = String(dados.validade || "").trim();

    if (!textoTitulo || !textoMensagem) {
      return;
    }

    if (validade) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(validade)) {
        return;
      }

      const dataValidade = new Date(`${validade}T00:00:00`);

      if (
        Number.isNaN(dataValidade.getTime()) ||
        dataLocalISO() > validade
      ) {
        return;
      }
    }

    const identificador = criarIdentificadorNotificacao({
      titulo: textoTitulo,
      mensagem: textoMensagem,
      validade
    });

    if (notificacaoJaExibida(identificador)) {
      return;
    }

    titulo.textContent = textoTitulo;
    mensagem.textContent = textoMensagem;

    registrarNotificacaoExibida(identificador);

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");

    document.body.classList.add("notificacao-aberta");

    fechar.onclick = fecharNotificacao;

    confirmar.onclick = () => {
      fecharNotificacao();

      document.getElementById("titulo-cardapio")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    };

    modal.onclick = evento => {
      if (evento.target === modal) {
        fecharNotificacao();
      }
    };

    document.removeEventListener("keydown", tratarTeclaEscape);
    document.addEventListener("keydown", tratarTeclaEscape);

  } catch (erro) {
    console.warn("Não foi possível carregar a notificação:", erro);
  }
}

/* ==============================
   INICIALIZAÇÃO
============================== */

document.addEventListener("DOMContentLoaded", async () => {
  const manutencaoAtiva = await verificarManutencao();

  if (manutencaoAtiva) {
    window.location.replace("./manutencao.html");
    return;
  }

  carregarCardapio();
  carregarNotificacao();
  carregarInformacoesLoja();
});
