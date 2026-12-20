document.addEventListener("DOMContentLoaded", iniciarPainel);

function iniciarPainel() {
    const DONO = "netcodebr";
    const REPOSITORIO = "burguer";
    const BRANCH = "main";
    const PASTA = "cardapio";
    const ARQUIVO_JSON = "cardapio/cardapio.json";

    const campoArquivo = document.getElementById("arquivo");
    const campoToken = document.getElementById("token");
    const preview = document.getElementById("preview");
    const listaPreview = document.getElementById("listaPreview");
    const quantidadeImagens = document.getElementById("quantidadeImagens");
    const botaoPublicar = document.getElementById("publicar");
    const botaoExcluir = document.getElementById("excluir");
    const botaoLimparToken = document.getElementById("limparToken");
    const status = document.getElementById("status");

    let arquivosSelecionados = [];

    const URL_API = `https://api.github.com/repos/${DONO}/${REPOSITORIO}/contents`;

    // Recupera o token salvo neste navegador.
    campoToken.value = localStorage.getItem("chaves_burguer_token") || "";

    function mostrarStatus(mensagem, tipo = "") {
        status.textContent = mensagem;
        status.className = "status";

        if (tipo) {
            status.classList.add(tipo);
        }
    }

    function obterToken() {
        const token = campoToken.value.trim();

        if (!token) {
            throw new Error("Informe seu token do GitHub.");
        }

        localStorage.setItem("chaves_burguer_token", token);
        return token;
    }

    function urlArquivo(caminho) {
        const caminhoSeguro = caminho
            .split("/")
            .map(parte => encodeURIComponent(parte))
            .join("/");

        return `${URL_API}/${caminhoSeguro}?ref=${BRANCH}`;
    }

    async function requisicaoGitHub(url, token, opcoes = {}) {
        const resposta = await fetch(url, {
            ...opcoes,
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: `Bearer ${token}`,
                "X-GitHub-Api-Version": "2022-11-28",
                ...(opcoes.headers || {})
            }
        });

        const dados = await resposta.json().catch(() => ({}));

        if (!resposta.ok) {
            throw new Error(
                dados.message || `Erro do GitHub: ${resposta.status}`
            );
        }

        return dados;
    }

    async function consultarArquivo(caminho, token) {
        const resposta = await fetch(urlArquivo(caminho), {
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: `Bearer ${token}`,
                "X-GitHub-Api-Version": "2022-11-28"
            }
        });

        if (resposta.status === 404) {
            return null;
        }

        const dados = await resposta.json().catch(() => ({}));

        if (!resposta.ok) {
            throw new Error(
                dados.message || `Erro do GitHub: ${resposta.status}`
            );
        }

        return dados;
    }

    async function listarPasta(token) {
        const url = `${URL_API}/${PASTA}?ref=${BRANCH}`;

        const resposta = await fetch(url, {
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: `Bearer ${token}`,
                "X-GitHub-Api-Version": "2022-11-28"
            }
        });

        if (resposta.status === 404) {
            return [];
        }

        const dados = await resposta.json().catch(() => ({}));

        if (!resposta.ok) {
            throw new Error(
                dados.message || `Erro ao listar pasta: ${resposta.status}`
            );
        }

        return Array.isArray(dados) ? dados : [];
    }

    async function converterBase64(arquivo) {
        return new Promise((resolve, reject) => {
            const leitor = new FileReader();

            leitor.onload = () => {
                const resultado = leitor.result;
                resolve(resultado.split(",")[1]);
            };

            leitor.onerror = () => {
                reject(new Error(`Não foi possível ler ${arquivo.name}.`));
            };

            leitor.readAsDataURL(arquivo);
        });
    }

    async function enviarArquivo(caminho, conteudo, token, mensagem) {
        const existente = await consultarArquivo(caminho, token);

        const corpo = {
            message: mensagem,
            content: conteudo,
            branch: BRANCH
        };

        if (existente && existente.sha) {
            corpo.sha = existente.sha;
        }

        return requisicaoGitHub(
            `${URL_API}/${caminho.split("/")
                .map(parte => encodeURIComponent(parte)).join("/")}`,
            token,
            {
                method: "PUT",
                body: JSON.stringify(corpo)
            }
        );
    }

    async function excluirArquivoGitHub(caminho, token) {
        const existente = await consultarArquivo(caminho, token);

        if (!existente || !existente.sha) {
            return false;
        }

        await requisicaoGitHub(
            `${URL_API}/${caminho.split("/")
                .map(parte => encodeURIComponent(parte)).join("/")}`,
            token,
            {
                method: "DELETE",
                body: JSON.stringify({
                    message: `Removendo ${caminho}`,
                    sha: existente.sha,
                    branch: BRANCH
                })
            }
        );

        return true;
    }

    function arquivoGerenciado(nome) {
        return (
            /^pagina-\d+\.png$/i.test(nome) ||
            /^cardapio\.(png|jpg|jpeg|pdf)$/i.test(nome)
        );
    }

    async function limparArquivosAntigos(token, quantidadeAtual = 0) {
        const arquivos = await listarPasta(token);

        const paraExcluir = arquivos.filter(item => {
            if (item.type !== "file") return false;

            const nome = item.name;

            const pagina = nome.match(/^pagina-(\d+)\.png$/i);

            if (pagina) {
                return Number(pagina[1]) > quantidadeAtual;
            }

            return /^cardapio\.(png|jpg|jpeg|pdf)$/i.test(nome);
        });

        for (const item of paraExcluir) {
            await excluirArquivoGitHub(item.path, token);
        }

        return paraExcluir.length;
    }

    function mostrarPreview() {
        listaPreview.innerHTML = "";

        if (arquivosSelecionados.length === 0) {
            preview.hidden = true;
            return;
        }

        preview.hidden = false;

        quantidadeImagens.textContent =
            `${arquivosSelecionados.length} página(s)`;

        arquivosSelecionados.forEach((arquivo, indice) => {
            const item = document.createElement("div");
            item.className = "item-preview";

            const titulo = document.createElement("div");
            titulo.className = "item-preview-titulo";
            titulo.textContent =
                `Página ${String(indice + 1).padStart(2, "0")} — ${arquivo.name}`;

            const imagem = document.createElement("img");
            imagem.alt = `Prévia da página ${indice + 1}`;
            imagem.src = URL.createObjectURL(arquivo);

            item.appendChild(titulo);
            item.appendChild(imagem);
            listaPreview.appendChild(item);
        });
    }

    campoArquivo.addEventListener("change", () => {
        arquivosSelecionados = Array.from(campoArquivo.files || []);

        const invalidos = arquivosSelecionados.filter(arquivo => {
            return arquivo.type !== "image/png" &&
                !arquivo.name.toLowerCase().endsWith(".png");
        });

        if (invalidos.length > 0) {
            arquivosSelecionados = [];
            campoArquivo.value = "";
            mostrarPreview();
            mostrarStatus("Selecione somente imagens PNG.", "erro");
            return;
        }

        if (arquivosSelecionados.length === 0) {
            mostrarPreview();
            mostrarStatus("Selecione as imagens do cardápio.");
            return;
        }

        const muitoGrandes = arquivosSelecionados.filter(
            arquivo => arquivo.size > 20 * 1024 * 1024
        );

        if (muitoGrandes.length > 0) {
            arquivosSelecionados = [];
            campoArquivo.value = "";
            mostrarPreview();
            mostrarStatus(
                "Cada imagem deve ter no máximo 20 MB. Reduza o tamanho dos arquivos e tente novamente.",
                "erro"
            );
            return;
        }

        mostrarPreview();

        mostrarStatus(
            `${arquivosSelecionados.length} imagem(ns) selecionada(s). Confira a ordem antes de publicar.`
        );
    });

    botaoLimparToken.addEventListener("click", () => {
        localStorage.removeItem("chaves_burguer_token");
        campoToken.value = "";
        mostrarStatus("Token removido deste navegador.");
    });

    botaoPublicar.addEventListener("click", async () => {
        if (arquivosSelecionados.length === 0) {
            mostrarStatus("Selecione pelo menos uma imagem PNG.", "erro");
            return;
        }

        let token;

        try {
            token = obterToken();
        } catch (erro) {
            mostrarStatus(erro.message, "erro");
            return;
        }

        botaoPublicar.disabled = true;
        botaoExcluir.disabled = true;

        try {
            const imagens = [];

            for (let i = 0; i < arquivosSelecionados.length; i++) {
                const arquivo = arquivosSelecionados[i];

                const numero = String(i + 1).padStart(2, "0");
                const nome = `pagina-${numero}.png`;
                const caminho = `${PASTA}/${nome}`;

                mostrarStatus(
                    `Enviando página ${i + 1} de ${arquivosSelecionados.length}: ${arquivo.name}`
                );

                const base64 = await converterBase64(arquivo);

                await enviarArquivo(
                    caminho,
                    base64,
                    token,
                    `Publicando página ${numero} do cardápio`
                );

                imagens.push({
                    arquivo: nome
                });
            }

            mostrarStatus("Atualizando a lista de páginas do cardápio...");

            const dadosCardapio = {
                tipo: "galeria",
                imagens,
                atualizadoEm: new Date().toISOString()
            };

            const json = JSON.stringify(dadosCardapio, null, 2);
            const jsonBase64 = btoa(
                unescape(encodeURIComponent(json))
            );

            await enviarArquivo(
                ARQUIVO_JSON,
                jsonBase64,
                token,
                "Atualizando cardápio Chaves Burguer"
            );

            mostrarStatus("Removendo páginas antigas...");

            await limparArquivosAntigos(
                token,
                arquivosSelecionados.length
            );

            mostrarStatus(
                `Cardápio publicado com sucesso! ${imagens.length} página(s) disponíveis.`,
                "sucesso"
            );

            arquivosSelecionados = [];
            campoArquivo.value = "";
            mostrarPreview();

        } catch (erro) {
            console.error(erro);

            mostrarStatus(
                `Não foi possível concluir a publicação: ${erro.message}`,
                "erro"
            );

        } finally {
            botaoPublicar.disabled = false;
            botaoExcluir.disabled = false;
        }
    });

    botaoExcluir.addEventListener("click", async () => {
        const confirmar = confirm(
            "Tem certeza de que deseja excluir todas as páginas do cardápio publicado?"
        );

        if (!confirmar) return;

        let token;

        try {
            token = obterToken();
        } catch (erro) {
            mostrarStatus(erro.message, "erro");
            return;
        }

        botaoPublicar.disabled = true;
        botaoExcluir.disabled = true;

        try {
            mostrarStatus("Atualizando o cardápio público...");

            const dadosVazios = {
                tipo: "galeria",
                imagens: [],
                atualizadoEm: new Date().toISOString()
            };

            const json = JSON.stringify(dadosVazios, null, 2);
            const jsonBase64 = btoa(
                unescape(encodeURIComponent(json))
            );

            await enviarArquivo(
                ARQUIVO_JSON,
                jsonBase64,
                token,
                "Removendo cardápio Chaves Burguer"
            );

            mostrarStatus("Excluindo imagens publicadas...");

            await limparArquivosAntigos(token, 0);

            mostrarStatus(
                "Cardápio excluído com sucesso!",
                "sucesso"
            );

        } catch (erro) {
            console.error(erro);

            mostrarStatus(
                `Não foi possível excluir o cardápio: ${erro.message}`,
                "erro"
            );

        } finally {
            botaoPublicar.disabled = false;
            botaoExcluir.disabled = false;
        }
    });

    mostrarStatus("Painel Chaves Burguer inicializado com sucesso.");
}