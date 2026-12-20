async function carregarCardapio() {
    const carregando = document.getElementById("carregando");
    const erro = document.getElementById("erro");
    const conteudo = document.getElementById("conteudo");

    const imagem = document.getElementById("imagemCardapio");
    const visualizadorPDF = document.getElementById("visualizadorPDF");
    const pdf = document.getElementById("pdfCardapio");

    try {
        const resposta = await fetch(
            `cardapio.json?v=${Date.now()}`,
            { cache: "no-store" }
        );

        if (!resposta.ok) {
            throw new Error("Não foi possível carregar o cardápio.");
        }

        const dados = await resposta.json();

        if (!dados.arquivo || !dados.tipo) {
            throw new Error("Cardápio ainda não publicado.");
        }

        const caminho = `${dados.arquivo}?v=${Date.now()}`;

        if (dados.tipo === "imagem") {
            imagem.hidden = false;
            visualizadorPDF.hidden = true;

            imagem.onload = () => {
                carregando.hidden = true;
                erro.hidden = true;
                conteudo.hidden = false;
            };

            imagem.onerror = () => {
                carregando.hidden = true;
                conteudo.hidden = true;
                erro.hidden = false;
            };

            imagem.src = caminho;

        } else if (dados.tipo === "pdf") {
            imagem.hidden = true;

            pdf.src = caminho + "#toolbar=0&navpanes=0&scrollbar=1";

            visualizadorPDF.hidden = false;
            conteudo.hidden = false;
            carregando.hidden = true;
            erro.hidden = true;

        } else {
            throw new Error("Formato de cardápio inválido.");
        }

    } catch (e) {
        carregando.hidden = true;
        conteudo.hidden = true;
        erro.hidden = false;

        console.error(e);
    }
}

carregarCardapio();