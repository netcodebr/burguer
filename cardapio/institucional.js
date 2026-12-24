
"use strict";

(async function atualizarDadosInstitucionais() {
  function formatarTelefone(numero) {
    const digitos = String(numero || "").replace(/\D/g, "");

    if (digitos.length === 13 && digitos.startsWith("55")) {
      return `+55 ${digitos.slice(2, 4)} ${digitos.slice(4, 9)}-${digitos.slice(9)}`;
    }

    if (digitos.length === 12 && digitos.startsWith("55")) {
      return `+55 ${digitos.slice(2, 4)} ${digitos.slice(4, 8)}-${digitos.slice(8)}`;
    }

    return digitos ? `+${digitos}` : "";
  }

  function resolverInstagram(valor) {
    const texto = String(valor || "").trim();
    if (!texto) return null;

    let usuario = "";
    let href = "";

    if (/^https?:\/\//i.test(texto)) {
      try {
        const url = new URL(texto);
        if (
          url.protocol === "https:" &&
          ["instagram.com", "www.instagram.com", "m.instagram.com"].includes(url.hostname)
        ) {
          href = url.href;
          const partes = url.pathname.split("/").filter(Boolean);
          usuario = partes[0] ? `@${partes[0]}` : "Instagram";
        }
      } catch {
        return null;
      }
    } else {
      const limpo = texto.replace(/^@/, "");
      if (/^[a-zA-Z0-9._]+$/.test(limpo)) {
        usuario = `@${limpo}`;
        href = `https://www.instagram.com/${limpo}/`;
      }
    }

    return href ? { usuario, href } : null;
  }

  try {
    const resposta = await fetch("./informacoes.json?v=1", {
      cache: "no-store"
    });

    if (!resposta.ok) return;

    const dados = await resposta.json();
    if (!dados || typeof dados !== "object") return;

    const whatsappDigitos = String(dados.whatsapp || "").replace(/\D/g, "");
    if (whatsappDigitos.length >= 12 && whatsappDigitos.length <= 15) {
      const urlWhatsApp = `https://wa.me/${whatsappDigitos}`;
      const linkNumero = document.getElementById("contatoWhatsAppLink");
      const botaoWhatsApp = document.getElementById("contatoWhatsAppBotao");

      if (linkNumero) {
        linkNumero.href = urlWhatsApp;
        linkNumero.textContent = formatarTelefone(whatsappDigitos);
      }

      if (botaoWhatsApp) {
        botaoWhatsApp.href = urlWhatsApp;
      }
    }

    const ig = resolverInstagram(dados.instagram);
    const linkInstagram = document.getElementById("contatoInstagramLink");
    if (ig && linkInstagram) {
      linkInstagram.href = ig.href;
      linkInstagram.textContent = ig.usuario;
    }

    const endereco = String(dados.endereco || "").trim();
    if (endereco) {
      const textoEndereco = document.getElementById("contatoEnderecoTexto");
      const linkMapa = document.getElementById("contatoMapaBotao");
      const sobreEndereco = document.getElementById("sobreEnderecoTexto");

      if (textoEndereco) textoEndereco.textContent = `${endereco}.`;
      if (sobreEndereco) sobreEndereco.textContent = `${endereco}.`;
      if (linkMapa) {
        linkMapa.href =
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(endereco);
      }
    }

    const dias = String(dados.dias || "").trim();
    const horario = String(dados.horario || "").trim();
    const textoFuncionamento = document.getElementById("contatoFuncionamentoTexto");
    if (textoFuncionamento && (dias || horario)) {
      textoFuncionamento.textContent = [dias, horario].filter(Boolean).join(", ") + ".";
    }
  } catch (erro) {
    console.warn("Não foi possível atualizar os dados institucionais:", erro);
  }
})();
