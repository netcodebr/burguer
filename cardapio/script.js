
const URL_CARDAPIO = "./cardapio.json";

const elementoCardapio = document.getElementById("cardapio");
const elementoMensagem = document.getElementById("mensagem");
const elementoAno = document.getElementById("ano");

if (elementoAno) {
  elementoAno.textContent = new Date().getFullYear();
}

function mostrarMensagem(texto) {
  elementoMensagem.textContent = texto;
}

function criarItem(item, indice) {
  const artigo = document.createElement("article");
  artigo.className = "item-cardapio";

  const imagem = document.createElement("img");
  imagem.src = `./${encodeURIComponent(item.arquivo)}`;
  imagem.alt = item.nome || `Página do cardápio ${indice + 1}`;
  imagem.loading = indice === 0 ? "eager" : "lazy";
  imagem.decoding = "async";

  imagem.addEventListener("error", () => {
    artigo.remove();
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
  try {
    const resposta = await fetch(`${URL_CARDAPIO}?v=${Date.now()}`, {
      cache: "no-store"
    });

    if (!resposta.ok) {
      throw new Error("Não foi possível acessar o cardápio.");
    }

    const dados = await resposta.json();

    if (!Array.isArray(dados) || dados.length === 0) {
      mostrarMensagem("Nosso cardápio está sendo atualizado. Volte em breve!");
      return;
    }

    const itensValidos = dados.filter(item =>
      item &&
      typeof item.arquivo === "string" &&
      /^[a-zA-Z0-9._-]+\.png$/i.test(item.arquivo)
    );

    if (itensValidos.length === 0) {
      mostrarMensagem("Nenhuma página do cardápio está disponível.");
      return;
    }

    elementoCardapio.replaceChildren(
      ...itensValidos.map(criarItem)
    );

    elementoMensagem.textContent = "";
  } catch (erro) {
    console.error(erro);
    mostrarMensagem("Não foi possível carregar o cardápio. Tente novamente mais tarde.");
  }
}

carregarCardapio();
