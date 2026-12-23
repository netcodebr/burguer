
"use strict";

const URL_CARDAPIO = "./cardapio.json";
const PASTA_IMAGENS = "./img/";

const elementoCardapio = document.getElementById("cardapio");
const elementoMensagem = document.getElementById("mensagem");

function mostrarMensagem(texto, tipo = "") {
  if (!elementoMensagem) return;

  elementoMensagem.textContent = texto;
  elementoMensagem.className = tipo;
}

async function carregarCardapio() {
  if (!elementoCardapio) {
    console.error('Elemento "#cardapio" não encontrado.');
    return;
  }

  try {
    const resposta = await fetch(URL_CARDAPIO, {
      cache: "no-cache"
    });

    if (!resposta.ok) {
      throw new Error(`Erro HTTP ${resposta.status}`);
    }

    const paginas = await resposta.json();

    if (!Array.isArray(paginas) || paginas.length === 0) {
      throw new Error("Nenhuma página cadastrada.");
    }

    elementoCardapio.replaceChildren();

    paginas.forEach((pagina, indice) => {
      const nomeArquivo = String(pagina.arquivo || "").trim();

      if (!/^[a-zA-Z0-9._-]+\.png$/i.test(nomeArquivo)) {
        console.error("Nome de imagem inválido:", nomeArquivo);
        return;
      }

      const card = document.createElement("div");
      card.className = "card-cardapio";

      const imagem = document.createElement("img");

      imagem.src = PASTA_IMAGENS + encodeURIComponent(nomeArquivo);
      imagem.alt = pagina.nome || `Página ${indice + 1}`;
      imagem.loading = "lazy";

      imagem.addEventListener("error", () => {
        console.error("Erro ao carregar:", nomeArquivo);
        card.classList.add("erro-imagem");
      });

      card.appendChild(imagem);
      elementoCardapio.appendChild(card);
    });

    if (!elementoCardapio.children.length) {
      throw new Error("Nenhuma imagem válida encontrada.");
    }

    mostrarMensagem("");

    console.log("Páginas cadastradas:", paginas);

  } catch (erro) {
    console.error("Erro ao carregar cardápio:", erro);

    mostrarMensagem(
      "Não foi possível carregar o cardápio. Tente novamente mais tarde.",
      "erro"
    );
  }
}

document.addEventListener("DOMContentLoaded", carregarCardapio);
