
"use strict";

const URL_CARDAPIO = "./cardapio.json";
const PASTA_IMAGENS = "./img/";
const URL_NOTIFICACAO = "./notificacao.json?v=3";

const CHAVE_NOTIFICACAO = "chaves_burguer_notificacao_exibida";

function mostrarMensagem(texto) {
  const elemento = document.getElementById("mensagem");

  if (elemento) {
    elemento.textContent = texto;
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

  card.appendChild(imagem);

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
  /*
    Identifica o aviso pelo conteúdo e pela validade.
    Se o administrador alterar qualquer um desses campos,
    será considerado um novo aviso.
  */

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

    /*
      Se o visitante já viu este mesmo aviso,
      não abre novamente, mesmo em outra visita.
    */

    if (notificacaoJaExibida(identificador)) {
      return;
    }

    titulo.textContent = textoTitulo;
    mensagem.textContent = textoMensagem;

    /*
      Registra antes de abrir o modal.
      Isso evita que recarregamentos façam o aviso reaparecer.
    */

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

document.addEventListener("DOMContentLoaded", () => {
  carregarCardapio();
  carregarNotificacao();
});
