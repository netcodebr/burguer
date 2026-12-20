
"use strict";

const carregando = document.getElementById("carregando");
const erro = document.getElementById("erro");
const area = document.getElementById("areaCardapio");
const imagem = document.getElementById("imagemCardapio");
const pdf = document.getElementById("pdfCardapio");

document.getElementById("ano").textContent = new Date().getFullYear();

async function carregarCardapio() {
    try {
        const resposta = await fetch("cardapio.json?v=" + Date.now(), {
            cache: "no-store"
        });

        if (!resposta.ok) {
            throw new Error("Não foi possível consultar o cardápio.");
        }

        const dados = await resposta.json();

        carregando.hidden = true;

        if (!dados.arquivo || !dados.tipo) {
            erro.textContent = "Nenhum cardápio publicado no momento.";
            erro.hidden = false;
            return;
        }

        const arquivo = encodeURIComponent(dados.arquivo);
        const url = arquivo + "?v=" + Date.now();

        area.hidden = false;

        if (dados.tipo === "imagem") {
            imagem.src = url;
            imagem.hidden = false;

            imagem.onerror = () => {
                area.hidden = true;
                erro.textContent = "Não foi possível carregar a imagem do cardápio.";
                erro.hidden = false;
            };

        } else if (dados.tipo === "pdf") {
            pdf.src = url;
            pdf.hidden = false;

        } else {
            throw new Error("Formato de cardápio inválido.");
        }

    } catch (e) {
        carregando.hidden = true;
        erro.textContent = e.message;
        erro.hidden = false;
        console.error(e);
    }
}

carregarCardapio();
