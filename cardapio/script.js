"use strict";

const URL_CARDAPIO = "./cardapio.json";
const PASTA_IMAGENS = "./img/";
const URL_NOTIFICACAO = "./notificacao.json?v=2";

const CHAVE_NOTIFICACAO = "chaves_burguer_notificacao_exibida";

function mostrarMensagem(texto) {
  const elemento = document.getElementById("mensagem");

  if (elemento) elemento.textContent = texto;
}

function criarCard(pagina, indice) {
  const card = document.createElement("article");
  card.className = "card-cardapio item-cardapio";

  const imagem = document.createElement("img");

  imagem.src = PASTA_IMAGENS + pagina.arquivo;
  imagem.alt = pagina.nome || `Página ${indice + 1}`;
  imagem.loading = "lazy";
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
      pagina.arquivo.toLowerCase().endsWith(".png")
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

function dataLocalISO() {
  const agora = new Date();

  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

function fecharNotificacao(fingerprint) {
  const modal = document.getElementById("modalNotificacao");

  if (!modal) return;

  modal.hidden = true;
  modal.setAttribute("aria-hidden", "true");

  try {
    sessionStorage.setItem(CHAVE_NOTIFICACAO, fingerprint);
  } catch (erro) {
    console.warn("Não foi possível registrar a notificação.", erro);
  }

  document.body.style.overflow = "";
}

async function carregarNotificacao() {
  const modal = document.getElementById("modalNotificacao");
  const titulo = document.getElementById("notificacaoTituloPublico");
  const mensagem = document.getElementById("notificacaoMensagemPublica");
  const fechar = document.getElementById("fecharNotificacao");
  const confirmar = document.getElementById("confirmarNotificacao");

  if (!modal || !titulo || !mensagem || !fechar || !confirmar) return;

  try {
    const resposta = await fetch(URL_NOTIFICACAO, {
      cache: "no-store"
    });

    if (!resposta.ok) return;

    const dados = await resposta.json();

    if (!dados || dados.ativo !== true) return;

    const textoTitulo = String(dados.titulo || "").trim();
    const textoMensagem = String(dados.mensagem || "").trim();
    const validade = String(dados.validade || "").trim();

    if (!textoTitulo || !textoMensagem) return;

    if (validade) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(validade)) return;
      if (dataLocalISO() > validade) return;
    }

    const fingerprint = JSON.stringify({
      titulo: textoTitulo,
      mensagem: textoMensagem,
      validade
    });

    try {
      if (sessionStorage.getItem(CHAVE_NOTIFICACAO) === fingerprint) {
        return;
      }
    } catch (erro) {
      console.warn("Não foi possível consultar a sessão.", erro);
    }

    titulo.textContent = textoTitulo;
    mensagem.textContent = textoMensagem;

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");

    document.body.style.overflow = "hidden";

    fechar.onclick = () => fecharNotificacao(fingerprint);

    confirmar.onclick = () => {
      fecharNotificacao(fingerprint);

      document.getElementById("titulo-cardapio")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    };

    modal.onclick = evento => {
      if (evento.target === modal) {
        fecharNotificacao(fingerprint);
      }
    };

    const teclaEscape = evento => {
      if (evento.key === "Escape" && !modal.hidden) {
        fecharNotificacao(fingerprint);
        document.removeEventListener("keydown", teclaEscape);
      }
    };

    document.addEventListener("keydown", teclaEscape);

  } catch (erro) {
    console.warn("Não foi possível carregar a notificação:", erro);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  carregarCardapio();
  carregarNotificacao();
});