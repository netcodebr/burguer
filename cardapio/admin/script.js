const DONO = "netcodebr";
const REPOSITORIO = "burguer";

const campoArquivo = document.getElementById("arquivo");
const campoToken = document.getElementById("token");

const botaoPublicar = document.getElementById("publicar");
const botaoLimparToken = document.getElementById("limparToken");

const status = document.getElementById("status");

const preview = document.getElementById("preview");
const previewImagem = document.getElementById("previewImagem");
const previewPDF = document.getElementById("previewPDF");

let arquivoSelecionado = null;
let tipoSelecionado = null;
let urlPreview = null;

// Recupera token salvo neste navegador
try {
    campoToken.value =
        localStorage.getItem("chaves_burguer_token") || "";
} catch (erro) {
    console.warn("Não foi possível acessar o armazenamento local.");
}

// Salva token automaticamente
campoToken.addEventListener("input", () => {
    try {
        localStorage.setItem(
            "chaves_burguer_token",
            campoToken.value.trim()
        );
    } catch (erro) {
        mostrarStatus("Não foi possível salvar o token neste navegador.");
    }
});

// Apaga token salvo
botaoLimparToken.addEventListener("click", () => {
    localStorage.removeItem("chaves_burguer_token");
    campoToken.value = "";

    mostrarStatus("Token apagado deste navegador.");
});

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

    if (
        !["image/png", "image/jpeg", "application/pdf"].includes(tipo)
    ) {
        mostrarStatus("Formato inválido. Escolha PNG, JPG ou PDF.");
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

    tipoSelecionado =
        tipo === "application/pdf" ? "pdf" : "imagem";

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

function mostrarStatus(mensagem) {
    status.textContent = mensagem;
}

// Converte arquivo em Base64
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

// Converte texto para Base64
function textoParaBase64(texto) {
    const bytes = new TextEncoder().encode(texto);

    let binario = "";

    bytes.forEach(byte => {
        binario += String.fromCharCode(byte);
    });

    return btoa(binario);
}

// Comunicação com GitHub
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

// Consulta arquivo existente
async function obterSHA(caminho, token, branch) {
    const url =
        `https://api.github.com/repos/${DONO}/${REPOSITORIO}` +
        `/contents/${caminho}?ref=${encodeURIComponent(branch)}`;

    try {
        const dados = await requisicaoGitHub(url, token);
        return dados.sha;

    } catch (erro) {
        if (erro.status === 404) {
            return null;
        }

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

    const sha = await obterSHA(caminho, token, branch);

    const corpo = {
        message: mensagem,
        content: conteudo,
        branch
    };

    if (sha) {
        corpo.sha = sha;
    }

    return requisicaoGitHub(url, token, {
        method: "PUT",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify(corpo)
    });
}

// Publicação
botaoPublicar.addEventListener("click", async () => {
    const token = campoToken.value.trim();

    if (!arquivoSelecionado) {
        mostrarStatus("Selecione uma imagem ou PDF.");
        return;
    }

    if (!token) {
        mostrarStatus("Informe seu token do GitHub.");
        campoToken.focus();
        return;
    }

    botaoPublicar.disabled = true;

    try {
        mostrarStatus("Conectando ao GitHub...");

        const apiBase =
            `https://api.github.com/repos/${DONO}/${REPOSITORIO}`;

        const repositorio = await requisicaoGitHub(apiBase, token);

        const branch = repositorio.default_branch;

        if (!branch) {
            throw new Error("Não foi possível identificar a branch principal.");
        }

        mostrarStatus("Preparando o arquivo...");

        const extensao =
            tipoSelecionado === "pdf"
                ? "pdf"
                : arquivoSelecionado.type === "image/png"
                    ? "png"
                    : "jpg";

        const nomeArquivo = `cardapio.${extensao}`;
        const caminhoArquivo = `cardapio/${nomeArquivo}`;

        const conteudo = await converterBase64(arquivoSelecionado);

        mostrarStatus("Enviando a arte para o GitHub...");

        await enviarArquivo(
            caminhoArquivo,
            conteudo,
            "Atualiza cardápio do Chaves Burguer",
            token,
            branch
        );

        const configuracao = {
            arquivo: nomeArquivo,
            tipo: tipoSelecionado,
            atualizadoEm: new Date().toISOString()
        };

        mostrarStatus("Atualizando o cardápio público...");

        await enviarArquivo(
            "cardapio/cardapio.json",
            textoParaBase64(
                JSON.stringify(configuracao, null, 2)
            ),
            "Atualiza configuração do cardápio Chaves Burguer",
            token,
            branch
        );

        mostrarStatus(
            "Cardápio publicado com sucesso! " +
            "Aguarde alguns instantes para a atualização do site."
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
    }
});