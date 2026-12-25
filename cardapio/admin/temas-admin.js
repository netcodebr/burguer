"use strict";

(function () {
  const ARQUIVO = "cardapio/temas.json";

  const EVENTOS = Object.freeze([
    { id: "nenhum", nome: "Desativado", periodo: "Sem tema" },

    { id: "hamburguer", nome: "Hambúrguer Clássico", periodo: "Lanche" },
    { id: "bacon", nome: "Bacon Crocante", periodo: "Lanche" },
    { id: "churrasco", nome: "Churrasco na Brasa", periodo: "Lanche" },
    { id: "frango-crocante", nome: "Frango Crocante", periodo: "Lanche" },
    { id: "cheddar", nome: "Cheddar Cremoso", periodo: "Lanche" },
    { id: "picante", nome: "Pimenta e Jalapeño", periodo: "Lanche" },
    { id: "vegetariano", nome: "Verde da Horta", periodo: "Lanche" },
    { id: "milkshake", nome: "Milkshake Gelado", periodo: "Lanche" },

    { id: "promocao", nome: "Promoção Relâmpago", periodo: "Promoção" },
    { id: "combo", nome: "Combo Dobrado", periodo: "Promoção" },
    { id: "black-friday", nome: "Black Friday", periodo: "Promoção" },

    { id: "natal", nome: "Natal", periodo: "Dezembro" },
    { id: "ano-novo", nome: "Ano Novo", periodo: "Dezembro a janeiro" },
    { id: "pascoa", nome: "Páscoa", periodo: "Março a abril" },
    { id: "carnaval", nome: "Carnaval", periodo: "Fevereiro" },
    { id: "festa-junina", nome: "Festa Junina", periodo: "Junho" },
    { id: "dia-dos-pais", nome: "Dia dos Pais", periodo: "Agosto" },
    { id: "halloween", nome: "Halloween", periodo: "Outubro" },
    { id: "dia-dos-namorados", nome: "Dia dos Namorados", periodo: "Junho" }
  ]);

  const IDS_VALIDOS = EVENTOS.map(evento => evento.id);

  const $ = id => document.getElementById(id);

  const {
    obterToken,
    base64ParaTexto,
    textoParaBase64,
    mensagemErroGitHub,
    consultarCaminho,
    salvarCaminho
  } = window.GitHubAdmin;

  const lista = $("listaTemas");
  const botaoSalvar = $("salvarTema");
  const botaoRecarregar = $("recarregarTemas");
  const statusTemas = $("statusTemas");

  let salvo = "nenhum";
  let sha = null;
  let ocupado = false;

  function nomeDo(id) {
    const evento = EVENTOS.find(item => item.id === id);
    return evento ? evento.nome : id;
  }

  function mostrar(mensagem, tipo = "") {
    statusTemas.textContent = mensagem;
    statusTemas.className = `status ${tipo}`.trim();
  }

  function selecionado() {
    const marcado = lista.querySelector('input[name="tema"]:checked');
    return marcado ? marcado.value : "nenhum";
  }

  function atualizarBotaoSalvar() {
    botaoSalvar.disabled = ocupado || selecionado() === salvo;
  }

  function bloquear(valor) {
    ocupado = valor;
    botaoRecarregar.disabled = valor;
    lista.querySelectorAll('input[name="tema"]').forEach(radio => {
      radio.disabled = valor;
    });
    atualizarBotaoSalvar();
  }

  function desenharLista(ativo) {
    lista.innerHTML = "";

    EVENTOS.forEach(evento => {
      const item = document.createElement("label");
      item.className = "tema-opcao";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "tema";
      radio.value = evento.id;
      radio.checked = evento.id === ativo;
      radio.addEventListener("change", atualizarBotaoSalvar);

      const texto = document.createElement("span");

      const nome = document.createElement("strong");
      nome.textContent = evento.nome;

      const periodo = document.createElement("small");
      periodo.textContent = evento.periodo;

      texto.append(nome, periodo);
      item.append(radio, texto);
      lista.append(item);
    });

    atualizarBotaoSalvar();
  }

  async function carregar() {
    if (ocupado) return;

    if (!obterToken()) {
      sha = null;
      salvo = "nenhum";
      desenharLista("nenhum");
      mostrar("Conecte-se ao GitHub no painel para carregar o tema atual.", "aviso");
      return;
    }

    bloquear(true);
    mostrar("Carregando tema atual...", "aviso");

    try {
      const dados = await consultarCaminho(ARQUIVO);

      let ativo = "nenhum";
      sha = null;

      if (dados) {
        if (dados.type !== "file" || !dados.content) {
          throw new Error("O arquivo temas.json não contém dados válidos.");
        }

        const config = JSON.parse(base64ParaTexto(dados.content));
        ativo = IDS_VALIDOS.includes(config.ativo) ? config.ativo : "nenhum";
        sha = dados.sha;
      }

      salvo = ativo;
      desenharLista(ativo);
      mostrar(`Tema atual: ${nomeDo(ativo)}.`, "sucesso");
    } catch (erro) {
      console.error("Erro ao carregar tema:", erro);
      mostrar(`Não foi possível carregar: ${mensagemErroGitHub(erro)}`, "erro");
    } finally {
      bloquear(false);
    }
  }

  async function salvar() {
    if (ocupado) return;

    const escolha = selecionado();
    bloquear(true);
    mostrar("Publicando tema...", "aviso");

    try {
      // Busca o sha atual para não sobrescrever uma alteração feita em outro lugar.
      const existente = await consultarCaminho(ARQUIVO);

      const conteudo = JSON.stringify({ ativo: escolha }, null, 2) + "\n";

      const resposta = await salvarCaminho(
        ARQUIVO,
        textoParaBase64(conteudo),
        `Tema sazonal: ${nomeDo(escolha)}`,
        existente?.sha || sha || null
      );

      salvo = escolha;
      sha = resposta?.content?.sha || null;

      mostrar(
        `Tema "${nomeDo(escolha)}" publicado. Pode levar alguns instantes para aparecer no site.`,
        "sucesso"
      );
    } catch (erro) {
      console.error("Erro ao publicar tema:", erro);
      mostrar(`Erro ao publicar: ${mensagemErroGitHub(erro)}`, "erro");
    } finally {
      bloquear(false);
    }
  }

  botaoSalvar.addEventListener("click", salvar);
  botaoRecarregar.addEventListener("click", carregar);

  desenharLista("nenhum");
  carregar();
})();