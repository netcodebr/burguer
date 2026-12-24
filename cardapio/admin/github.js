
"use strict";

(function () {
  const CONFIG = Object.freeze({
    dono: "netcodebr",
    repositorio: "burguer",
    branch: "main",
    pasta: "cardapio/img",
    arquivoCardapio: "cardapio/cardapio.json",
    arquivoNotificacao: "cardapio/notificacao.json",
    arquivoManutencao: "cardapio/manutencao.json",
    arquivoInformacoes: "cardapio/informacoes.json"
  });

  const API = `https://api.github.com/repos/${CONFIG.dono}/${CONFIG.repositorio}/contents`;
  const STORAGE_TOKEN = "chaves_burguer_github_token";

  let tokenMemoria = "";

  try {
    tokenMemoria = sessionStorage.getItem(STORAGE_TOKEN) || "";
  } catch {
    tokenMemoria = "";
  }

  function obterToken() {
    if (tokenMemoria) return tokenMemoria;

    try {
      tokenMemoria = sessionStorage.getItem(STORAGE_TOKEN) || "";
    } catch {
      tokenMemoria = "";
    }

    return tokenMemoria;
  }

  function definirToken(valor) {
    tokenMemoria = String(valor || "").trim();

    try {
      if (tokenMemoria) {
        sessionStorage.setItem(STORAGE_TOKEN, tokenMemoria);
      } else {
        sessionStorage.removeItem(STORAGE_TOKEN);
      }
      return true;
    } catch {
      return false;
    }
  }

  function limparToken() {
    tokenMemoria = "";

    try {
      sessionStorage.removeItem(STORAGE_TOKEN);
    } catch {
      // O navegador pode bloquear o armazenamento.
    }
  }

  function codificarCaminho(caminho) {
    return caminho
      .split("/")
      .map(parte => encodeURIComponent(parte))
      .join("/");
  }

  function urlConteudo(caminho) {
    return `${API}/${codificarCaminho(caminho)}?ref=${encodeURIComponent(CONFIG.branch)}`;
  }

  function base64ParaTexto(base64) {
    const limpo = base64.replace(/\s/g, "");
    const binario = atob(limpo);

    const bytes = Uint8Array.from(
      binario,
      caractere => caractere.charCodeAt(0)
    );

    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }

  function textoParaBase64(texto) {
    const bytes = new TextEncoder().encode(texto);
    const partes = [];

    for (let i = 0; i < bytes.length; i += 0x8000) {
      partes.push(
        String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      );
    }

    return btoa(partes.join(""));
  }

  function mensagemErroGitHub(erro) {
    if (erro.status === 401) {
      return "Token inválido ou expirado. Reconecte ao GitHub.";
    }

    if (erro.status === 403 && erro.rateLimit) {
      return "Limite de requisições do GitHub atingido. Aguarde um pouco.";
    }

    if (erro.status === 403) {
      return "Sem permissão. Confira Contents: Read and write no token.";
    }

    if (erro.status === 404) {
      return "Repositório, branch ou arquivo não encontrado.";
    }

    if (erro.status === 409 || erro.status === 422) {
      return "Conflito no GitHub. Atualize os dados e tente novamente.";
    }

    if (erro.status === 429) {
      return "Muitas requisições. Aguarde e tente novamente.";
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return "Sem conexão com a internet. Verifique sua conexão.";
    }

    return erro.message || "Ocorreu um erro inesperado.";
  }

  async function requisicao(url, opcoes = {}) {
    const token = obterToken();

    if (!token) {
      throw new Error("Conecte-se ao GitHub primeiro.");
    }

    let resposta;

    try {
      resposta = await fetch(url, {
        ...opcoes,
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          ...(opcoes.headers || {})
        }
      });
    } catch {
      throw new Error(
        "Não foi possível conectar ao GitHub. Verifique sua internet."
      );
    }

    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {
      const erro = new Error(
        dados.message || `Erro HTTP ${resposta.status}`
      );

      erro.status = resposta.status;
      erro.rateLimit =
        resposta.status === 403 &&
        resposta.headers.get("X-RateLimit-Remaining") === "0";

      if (resposta.status === 401) {
        limparToken();
      }

      throw erro;
    }

    return dados;
  }

  async function consultarCaminho(caminho) {
    try {
      return await requisicao(urlConteudo(caminho));
    } catch (erro) {
      if (erro.status === 404) return null;
      throw erro;
    }
  }

  async function salvarCaminho(caminho, conteudoBase64, mensagem, sha = null) {
    const corpo = {
      message: mensagem,
      content: conteudoBase64,
      branch: CONFIG.branch
    };

    if (sha) corpo.sha = sha;

    return requisicao(`${API}/${codificarCaminho(caminho)}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(corpo)
    });
  }

  async function excluirCaminho(caminho, mensagem, sha) {
    return requisicao(`${API}/${codificarCaminho(caminho)}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: mensagem,
        sha,
        branch: CONFIG.branch
      })
    });
  }

  window.GitHubAdmin = Object.freeze({
    CONFIG,
    API,
    STORAGE_TOKEN,
    obterToken,
    definirToken,
    limparToken,
    codificarCaminho,
    urlConteudo,
    base64ParaTexto,
    textoParaBase64,
    mensagemErroGitHub,
    requisicao,
    consultarCaminho,
    salvarCaminho,
    excluirCaminho
  });
})();
