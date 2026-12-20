const DONO = "netcodebr";
const REPOSITORIO = "burguer";

const campoArquivo = document.getElementById("arquivo");
const campoToken = document.getElementById("token");

const botaoPublicar = document.getElementById("publicar");
const botaoExcluir = document.getElementById("excluir");
const botaoLimparToken = document.getElementById("limparToken");

const status = document.getElementById("status");

const preview = document.getElementById("preview");
const previewImagem = document.getElementById("previewImagem");
const previewPDF = document.getElementById("previewPDF");

let arquivoSelecionado = null;
let tipoSelecionado = null;
let urlPreview = null;

const ARQUIVOS_CARDAPIO = [
    "cardapio/cardapio.png",
    "cardapio/cardapio.jpg",
    "cardapio/cardapio.pdf"
];

// Recupera token
try {
    campoToken.value =
        localStorage.getItem("chaves_burguer_token") || "";
} catch (erro) {
    console.warn("Armazenamento local indisponível.");
}

// Salva token
campoToken.addEventListener("input", () => {
    try {
        localStorage.setItem(
            "chaves_burguer_token",
            campoToken.value.trim()
        );
    } catch (erro) {
        mostrarStatus("Não foi possível salvar o token.");
    }
});

// Apaga token
botaoLimparToken.addEventListener("click", () => {
    localStorage.removeItem("chaves_burguer_token");
    campoToken.value = "";
    mostrarStatus("Token apagado deste navegador.");
});

function mostrarStatus(mensagem) {
    status.textContent = mensagem;
}

// Pré-visualização
campoArquivo.addEventListener("change", () => {
    arquivoSelecionado = campoArquivo.files[0] || null;

    preview.hidden = true;
    botaoPublicar.disabled = true;

    if (urlPreview) {
        URL.revokeObjectURL(urlPreview);
        urlPreview = null;
    }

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

// Base64 do arquivo
function converterBase64(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();

        leitor.onload = () => {
            resolve(leitor.result.split(",")[1]);
        };

        leitor.onerror = () => {
            reject(new Error("Erro ao ler o arquivo."));
        };

        leitor.readAsDataURL(arquivo);
    });
}

// Base64 de texto
function textoParaBase64(texto) {
    const bytes = new TextEncoder().encode(texto);
    let binario = "";

    bytes.forEach(byte => {
        binario += String.fromCharCode(byte);
    });

    return btoa(binario);
}

// Decodifica conteúdo Base64 do GitHub
function base64ParaTexto(base64) {
    const binario = atob(base64.replace(/\s/g, ""));
    const bytes = Uint8Array.from(
        binario,
        caractere => caractere.charCodeAt(0)
    );

    return new TextDecoder().decode(bytes);
}

// Requisição GitHub
async function requisicaoGitHub(url, token, opcoes = {}) {
    const resposta = await fetch(url, {
        ...opcoes,
        headers: {
            "Accept": "application/vnd.github+json",
            "Authorization": `Bearer ${token}`,
            "X-GitHub-Api-Version": "2022-11-28",
            ...(opcoes.headers || {})
        }
    });

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {
        const erro = new Error(
            dados.message || `Erro no GitHub (${resposta.status}).`
        );

        erro.status = resposta.status;
        throw erro;
    }

    return dados;
}

// Endereço da API de conteúdo
function urlArquivo(caminho, branch) {
    return (
        `https://api.github.com/repos/${DONO}/${REPOSITORIO}` +
        `/contents/${caminho}?ref=${encodeURIComponent(branch)}`
    );
}

// Consulta arquivo
async function consultarArquivo(caminho, token, branch) {
    try {
        return await requisicaoGitHub(
            urlArquivo(caminho, branch),
            token
        );
    } catch (erro) {
        if (erro.status === 404) return null;
        throw erro;
    }
}

// Envia ou atualiza arquivo
async function enviarArquivo(
    caminho,
    conteudo,
    mensagem,
    token,
    branch
) {
    const url =
        `https://api.github.com/repos/${DONO}/${REPOSITORIO}` +
        `/contents/${caminho}`;

    const existente = await consultarArquivo(caminho, token, branch);

    const corpo = {
        message: mensagem,
        content: conteudo,
        branch
    };

    if (existente) {
        corpo.sha = existente.sha;
    }

    return requisicaoGitHub(url, token, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(corpo)
    });
}

// Exclui arquivo do GitHub
async function excluirArquivo(caminho, token, branch) {
    const existente = await consultarArquivo(caminho, token, branch);

    if (!existente) {
        return false;
    }

    const url =
        `https://api.github.com/repos/${DONO}/${REPOSITORIO}` +
        `/contents/${caminho}`;

    await requisicaoGitHub(url, token, {
        method: "DELETE",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            message: `Remove ${caminho} do cardápio Chaves Burguer`,
            sha: existente.sha,
            branch
        })
    });

    return true;
}

// Obtém repositório e branch
async function obterRepositorio(token) {
    const url =
        `https://api.github.com/repos/${DONO}/${REPOSITORIO}`;

    const dados = await requisicaoGitHub(url, token);

    if (!dados.default_branch) {
        throw new Error("Branch principal não encontrada.");
    }

    return dados.default_branch;
}

// PUBLICAR CARDÁPIO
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

        const branch = await obterRepositorio(token);

        const extensao =
            tipoSelecionado === "pdf"
                ? "pdf"
                : arquivoSelecionado.type === "image/png"
                    ? "png"
                    : "jpg";

        const nomeArquivo = `cardapio.${extensao}`;
        const caminhoArquivo = `cardapio/${nomeArquivo}`;

        const conteudo = await converterBase64(arquivoSelecionado);

        mostrarStatus("Enviando nova arte...");

        // Publica a nova arte
        await enviarArquivo(
            caminhoArquivo,
            conteudo,
            "Atualiza cardápio Chaves Burguer",
            token,
            branch
        );

        // Atualiza configuração
        const configuracao = {
            arquivo: nomeArquivo,
            tipo: tipoSelecionado,
            atualizadoEm: new Date().toISOString()
        };

        await enviarArquivo(
            "cardapio/cardapio.json",
            textoParaBase64(
                JSON.stringify(configuracao, null, 2)
            ),
            "Atualiza configuração do cardápio",
            token,
            branch
        );

        // Remove formatos antigos, mantendo o recém-publicado
        for (const caminho of ARQUIVOS_CARDAPIO) {
            if (caminho !== caminhoArquivo) {
                await excluirArquivo(caminho, token, branch);
            }
        }

        mostrarStatus(
            "Cardápio publicado com sucesso! A atualização pode levar " +
            "alguns instantes para aparecer no site."
        );

        campoArquivo.value = "";
        arquivoSelecionado = null;
        tipoSelecionado = null;
        preview.hidden = true;

        if (urlPreview) {
            URL.revokeObjectURL(urlPreview);
            urlPreview = null;
        }

    } catch (erro) {
        mostrarStatus("Erro ao publicar: " + erro.message);

    } finally {
        botaoPublicar.disabled = !arquivoSelecionado;
        botaoExcluir.disabled = false;
    }
});

// EXCLUIR CARDÁPIO PUBLICADO
botaoExcluir.addEventListener("click", async () => {
    const token = campoToken.value.trim();

    if (!token) {
        mostrarStatus("Informe seu token do GitHub.");
        return;
    }

    const confirmar = confirm(
        "ATENÇÃO!\n\n" +
        "Deseja realmente excluir o cardápio publicado?\n\n" +
        "O site ficará sem cardápio até uma nova publicação."
    );

    if (!confirmar) return;

    botaoExcluir.disabled = true;
    botaoPublicar.disabled = true;

    try {
        mostrarStatus("Conectando ao GitHub...");

        const branch = await obterRepositorio(token);

        // Primeiro desativa a publicação pública
        const configAtual = await consultarArquivo(
            "cardapio/cardapio.json",
            token,
            branch
        );

        const configuracaoVazia = {
            arquivo: "",
            tipo: "",
            atualizadoEm: ""
        };

        await enviarArquivo(
            "cardapio/cardapio.json",
            textoParaBase64(
                JSON.stringify(configuracaoVazia, null, 2)
            ),
            "Remove publicação do cardápio Chaves Burguer",
            token,
            branch
        );

        // Depois exclui os arquivos de imagem e PDF
        let removidos = 0;

        for (const caminho of ARQUIVOS_CARDAPIO) {
            const removido = await excluirArquivo(
                caminho,
                token,
                branch
            );

            if (removido) removidos++;
        }

        mostrarStatus(
            `Cardápio excluído! ${removidos} arquivo(s) removido(s). ` +
            "O site público ficará sem cardápio até a próxima publicação."
        );

        campoArquivo.value = "";
        arquivoSelecionado = null;
        tipoSelecionado = null;
        preview.hidden = true;

        if (urlPreview) {
            URL.revokeObjectURL(urlPreview);
            urlPreview = null;
        }

    } catch (erro) {
        mostrarStatus("Erro ao excluir: " + erro.message);

    } finally {
        botaoExcluir.disabled = false;
        botaoPublicar.disabled = !arquivoSelecionado;
    }
});