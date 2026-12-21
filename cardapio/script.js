
"use strict";

const URL_CARDAPIO = "./cardapio.json";

const elementoCardapio = document.getElementById("cardapio");
const elementoMensagem = document.getElementById("mensagem");
const elementoAno = document.getElementById("ano");

if (elementoAno) {
  elementoAno.textContent = new Date().getFullYear();
}

function mostrarMensagem(texto) {
  if (elementoMensagem) {
    elementoMensagem.textContent = texto;
  }
}

function criarItem(item, indice) {
  const artigo = document.createElement("article");
  artigo.className = "item-cardapio";

  const imagem = document.createElement("img");

  imagem.src = `./${encodeURIComponent(item.arquivo.trim())}`;
  imagem.alt = item.nome || `Página do cardápio ${indice + 1}`;
  imagem.loading = indice < 2 ? "eager" : "lazy";
  imagem.decoding = "async";

  imagem.addEventListener("error", () => {
    console.error(`Erro ao carregar: ${item.arquivo}`);

    artigo.classList.add("imagem-com-erro");

    const aviso = document.createElement("p");
    aviso.className = "erro-imagem";
    aviso.textContent = `Imagem não encontrada: ${item.arquivo}`;

    artigo.appendChild(aviso);
  });

  artigo.appendChild(imagem);

  if (item.nome) {
    const informacoes = document.createElement("div");
    informacoes.className = "item-info";

    const titulo = document.createElement("h3");
    titulo.textContent = item.nome;

    informacoes.appendChild(titulo);
    artigo.appendChild(informacoes);
  }

  return artigo;
}

async function carregarCardapio() {
  if (!elementoCardapio) {
    console.error("Elemento #cardapio não encontrado.");
    return;
  }

  try {
    mostrarMensagem("Carregando cardápio...");

    const resposta = await fetch(
      `${URL_CARDAPIO}?v=${Date.now()}`,
      { cache: "no-store" }
    );

    if (!resposta.ok) {
      throw new Error(`Erro HTTP ${resposta.status}`);
    }

    const dados = await resposta.json();

    if (!Array.isArray(dados)) {
      throw new Error("O JSON não contém uma lista válida.");
    }

    const itensValidos = dados.filter(item =>
      item &&
      typeof item.arquivo === "string" &&
      /^[a-zA-Z0-9._-]+\.png$/i.test(item.arquivo.trim())
    );

    if (itensValidos.length === 0) {
      elementoCardapio.replaceChildren();
      mostrarMensagem("Nenhuma página do cardápio disponível.");
      return;
    }

    const paginas = itensValidos.map((item, indice) =>
      criarItem(item, indice)
    );

    elementoCardapio.replaceChildren(...paginas);

    mostrarMensagem(
      `${itensValidos.length} páginas do cardápio disponíveis.`
    );

    console.log("Páginas cadastradas:", itensValidos);

  } catch (erro) {
    console.error("Erro ao carregar cardápio:", erro);

    mostrarMensagem(
      "Não foi possível carregar o cardápio. Tente novamente mais tarde."
    );
  }
}

carregarCardapio();
