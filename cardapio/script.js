async function carregarCardapio() {
    const carregando = document.getElementById("carregando");
    const erro = document.getElementById("erro");
    const conteudo = document.getElementById("conteudo");
    const imagem = document.getElementById("imagemCardapio");
    const visualizadorPDF = document.getElementById("visualizadorPDF");
    const pdf = document.getElementById("pdfCardapio");
    const abrirPDF = document.getElementById("abrirPDF");

    try {
        const resposta = await fetch(
            `cardapio.json?v=${Date.now()}`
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
            imagem.src = caminho;
            imagem.hidden = false;
            visualizadorPDF.hidden = true;

            imagem.onerror = () => {
                conteudo.hidden = true;
                erro.hidden = false;
                carregando.hidden = true;
            };
        } else if (dados.tipo === "pdf") {
            imagem.hidden = true;
            pdf.src = caminho;
            abrirPDF.href = dados.arquivo;
            visualizadorPDF.hidden = false;
        } else {
            throw new Error("Formato de cardápio inválido.");
        }

        conteudo.hidden = false;
        erro.hidden = true;
    } catch (e) {
        erro.hidden = false;
        conteudo.hidden = true;
    } finally {
        carregando.hidden = true;
    }
}

carregarCardapio();