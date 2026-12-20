
"use strict";

const DONO = "netcodebr";
const REPOSITORIO = "burguer";
const TOKEN_KEY = "chaves_burguer_token";

const ARQUIVOS_CARDAPIO = [
    "cardapio/cardapio.png",
    "cardapio/cardapio.jpg",
    "cardapio/cardapio.pdf"
];

document.addEventListener("DOMContentLoaded", iniciarPainel);

function iniciarPainel() {
    const campoArquivo = document.getElementById("arquivo");
    const campoToken = document.getElementById("token");
    const botaoPublicar = document.getElementById("publicar");
    const botaoExcluir = document.getElementById("excluir");
    const botaoLimparToken = document.getElementById("limparToken");

    const status = document.getElementById("status");
    const preview = document.getElementById("preview");
    const previewImagem = document.getElementById("previewImagem");
    const previewPDF = document.getElementById("previewPDF");

    document.getElementById("ano").textContent = new Date().getFullYear();

    if (!campoArquivo || !campoToken || !botaoPublicar ||
        !botaoExcluir || !status) {
        console.error("Elementos do painel não encontrados.");
        return;
    }

    let arquivoSelecionado = null;
    let tipoSelecionado = null;
    let urlPreview = null;

    function mostrarStatus(mensagem) {
        status.textContent = mensagem;
    }

    try {
        campoToken.value = localStorage.getItem(TOKEN_KEY) || "";
    } catch (e) {
        console.warn("Não foi possível recuperar o token.");
    }

    campoToken.addEventListener("input", () => {
        try {
            localStorage.setItem(TOKEN_KEY, campoToken.value.trim());
        } catch (e) {
            mostrarStatus("Não foi possível salvar o token.");
        }
    });

    if (botaoLimparToken) {
        botaoLimparToken.addEventListener("click", () => {
            try {
                localStorage.removeItem(TOKEN_KEY);
            } catch (e) {}

            campoToken.value = "";
            mostrarStatus("Token apagado deste navegador.");
        });
    }

    function limparPreview() {
        if (urlPreview) {
            URL.revokeObjectURL(urlPreview);
            urlPreview = null;
        }

        preview.hidden = true;
    }

    campoArquivo.addEventListener("change", () => {
        arquivoSelecionado = campoArquivo.files[0] || null;
        tipoSelecionado = null;

        limparPreview();
        botaoPublicar.disabled = true;

        if (!arquivoSelecionado) return;

        const tipo = arquivoSelecionado.type;

        if (!["image/png", "image/jpeg", "application/pdf"].includes(tipo)) {
            mostrarStatus("Formato inválido. Use PNG, JPG ou PDF.");
            campoArquivo.value = "";
            arquivoSelecionado = null;
            return;
        }

        if (arquivoSelecionado.size > 20 * 1024 * 1024) {
            mostrarStatus("O arquivo deve ter no máximo 20 MB.");
            campoArquivo.value = "";
            arquivoSelecionado = null;
            return;
        }

        tipoSelecionado = tipo === "application/pdf" ? "pdf" : "imagem";

        urlPreview = URL.createObjectURL(arquivoSelecionado);

        if (tipoSelecionado === "imagem") {
            previewImagem.src = urlPreview;
            previewImagem.hidden = false;
            previewPDF.hidden = true;
        } else {
            previewPDF.src = urlPreview;
            previewPDF.hidden = false;
            previewImagem.hidden = true;
        }

        preview.hidden = false;
        botaoPublicar.disabled = false;

        mostrarStatus("Arquivo pronto para publicação.");
    });

    function textoParaBase64(texto) {
        const bytes = new TextEncoder().encode(texto);
        let binario = "";

        bytes.forEach(byte => {
            binario += String.fromCharCode(byte);
        });

        return btoa(binario);
    }

    function arquivoParaBase64(arquivo) {
        return new Promise((resolve, reject) => {
            const leitor = new FileReader();

            leitor.onload = () => resolve(leitor.result.split(",")[1]);
            leitor.onerror = () => reject(new Error("Erro ao ler arquivo."));

            leitor.readAsDataURL(arquivo);
        });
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
                dados.message || `Erro GitHub: ${resposta.status}`
            );
        }

        return dados;
    }

    function urlArquivo(caminho, branch) {
        return `https://api.github.com/repos/${DONO}/${REPOSITORIO}/contents/${caminho}?ref=${encodeURIComponent(branch)}`;
    }

    // 404 significa que o arquivo não existe.
    async function consultarArquivo(caminho, token, branch) {
        const resposta = await fetch(urlArquivo(caminho, branch), {
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: `Bearer ${token}`,
                "X-GitHub-Api-Version": "2022-11-28"
            }
        });

        if (resposta.status === 404) return null;

        const dados = await resposta.json().catch(() => ({}));

        if (!resposta.ok) {
            throw new Error(
                dados.message || `Erro GitHub: ${resposta.status}`
            );
        }

        return dados;
    }

    async function obterBranch(token) {
        const dados = await requisicaoGitHub(
            `https://api.github.com/repos/${DONO}/${REPOSITORIO}`,
            token
        );

        return dados.default_branch;
    }

    async function enviarArquivo(caminho, conteudo, mensagem, token, branch) {
        const url = `https://api.github.com/repos/${DONO}/${REPOSITORIO}/contents/${caminho}`;

        const existente = await consultarArquivo(caminho, token, branch);

        const corpo = {
            message: mensagem,
            content: conteudo,
            branch
        };

        if (existente) corpo.sha = existente.sha;

        return requisicaoGitHub(url, token, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(corpo)
        });
    }

    async function excluirArquivo(caminho, token, branch) {
        const existente = await consultarArquivo(caminho, token, branch);

        if (!existente) {
            console.log("Arquivo já inexistente:", caminho);
            return false;
        }

        const url = `https://api.github.com/repos/${DONO}/${REPOSITORIO}/contents/${caminho}`;

        await requisicaoGitHub(url, token, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: `Remove ${caminho} do cardápio Chaves Burguer`,
                sha: existente.sha,
                branch
            })
        });

        return true;
    }

    // PUBLICAR
    botaoPublicar.addEventListener("click", async () => {
        const token = campoToken.value.trim();

        if (!arquivoSelecionado) {
            mostrarStatus("Selecione uma imagem ou PDF.");
            return;
        }

        if (!token) {
            mostrarStatus("Informe seu token do GitHub.");
            return;
        }

        botaoPublicar.disabled = true;
        botaoExcluir.disabled = true;

        try {
            mostrarStatus("Conectando ao GitHub...");

            const branch = await obterBranch(token);

            const extensao = tipoSelecionado === "pdf"
                ? "pdf"
                : arquivoSelecionado.type === "image/png" ? "png" : "jpg";

            const caminho = `cardapio/cardapio.${extensao}`;

            const conteudo = await arquivoParaBase64(arquivoSelecionado);

            mostrarStatus("Enviando novo cardápio...");

            await enviarArquivo(
                caminho,
                conteudo,
                "Atualiza cardápio Chaves Burguer",
                token,
                branch
            );

            const configuracao = {
                arquivo: `cardapio.${extensao}`,
                tipo: tipoSelecionado,
                atualizadoEm: new Date().toISOString()
            };

            await enviarArquivo(
                "cardapio/cardapio.json",
                textoParaBase64(JSON.stringify(configuracao, null, 2)),
                "Atualiza configuração do cardápio",
                token,
                branch
            );

            let removidos = 0;

            for (const antigo of ARQUIVOS_CARDAPIO) {
                if (antigo !== caminho) {
                    if (await excluirArquivo(antigo, token, branch)) {
                        removidos++;
                    }
                }
            }

            mostrarStatus(
                `Cardápio publicado com sucesso! ${removidos} arquivo(s) antigo(s) removido(s).`
            );

            campoArquivo.value = "";
            arquivoSelecionado = null;
            tipoSelecionado = null;
            limparPreview();

        } catch (erro) {
            mostrarStatus("Erro ao publicar: " + erro.message);
            console.error(erro);
        } finally {
            botaoPublicar.disabled = !arquivoSelecionado;
            botaoExcluir.disabled = false;
        }
    });

    // EXCLUIR
    botaoExcluir.addEventListener("click", async () => {
        const token = campoToken.value.trim();

        if (!token) {
            mostrarStatus("Informe seu token do GitHub.");
            return;
        }

        const confirmar = confirm(
            "ATENÇÃO!\n\nDeseja realmente excluir o cardápio publicado?\n\nO site ficará sem cardápio até uma nova publicação."
        );

        if (!confirmar) return;

        botaoExcluir.disabled = true;
        botaoPublicar.disabled = true;

        try {
            mostrarStatus("Conectando ao GitHub...");

            const branch = await obterBranch(token);

            // Desativa a configuração pública primeiro.
            const configuracaoVazia = {
                arquivo: "",
                tipo: "",
                atualizadoEm: ""
            };

            await enviarArquivo(
                "cardapio/cardapio.json",
                textoParaBase64(JSON.stringify(configuracaoVazia, null, 2)),
                "Remove publicação do cardápio Chaves Burguer",
                token,
                branch
            );

            let removidos = 0;

            for (const caminho of ARQUIVOS_CARDAPIO) {
                if (await excluirArquivo(caminho, token, branch)) {
                    removidos++;
                }
            }

            mostrarStatus(
                `Cardápio excluído com sucesso! ${removidos} arquivo(s) removido(s).`
            );

            campoArquivo.value = "";
            arquivoSelecionado = null;
            tipoSelecionado = null;
            limparPreview();

        } catch (erro) {
            mostrarStatus("Erro ao excluir: " + erro.message);
            console.error(erro);
        } finally {
            botaoExcluir.disabled = false;
            botaoPublicar.disabled = !arquivoSelecionado;
        }
    });

    console.log("Painel Chaves Burguer inicializado com sucesso.");
}
