const URL_CARDAPIO = "./cardapio.json";

const carregando = document.getElementById("carregando");
const erro = document.getElementById("erro");
const conteudo = document.getElementById("conteudo");
const galeria = document.getElementById("galeriaCardapio");
const atualizacao = document.getElementById("atualizacao");

async function carregarCardapio() {
    try {
        const resposta = await fetch(
            `${URL_CARDAPIO}?t=${Date.now()}`,
            { cache: "no-store" }
        );

        if (!resposta.ok) {
            throw new Error("Não foi possível consultar o cardápio.");
        }

        const dados = await resposta.json();

        carregando.hidden = true;

        if (
            !dados.imagens ||
            !Array.isArray(dados.imagens) ||
            dados.imagens.length === 0
        ) {
            erro.textContent = "Nosso cardápio está sendo atualizado. Volte em breve!";
            erro.hidden = false;
            return;
        }

        galeria.innerHTML = "";

        dados.imagens.forEach((item, indice) => {
            const imagem = document.createElement("img");

            imagem.className = "pagina-cardapio";
            imagem.src = `${item.arquivo}?v=${encodeURIComponent(
                dados.atualizadoEm || "1"
            )}`;
            imagem.alt = `Página ${indice + 1} do cardápio Chaves Burguer`;
            imagem.loading = indice === 0 ? "eager" : "lazy";
            imagem.decoding = "async";

            imagem.onerror = () => {
                imagem.remove();
            };

            galeria.appendChild(imagem);
        });

        if (dados.atualizadoEm) {
            const data = new Date(dados.atualizadoEm);

            if (!Number.isNaN(data.getTime())) {
                atualizacao.textContent =
                    "Cardápio atualizado em " +
                    data.toLocaleDateString("pt-BR");
            }
        }

        conteudo.hidden = false;

    } catch (e) {
        console.error(e);
        carregando.hidden = true;
        erro.textContent = "Erro ao carregar o cardápio. Tente novamente.";
        erro.hidden = false;
    }
}

carregarCardapio();