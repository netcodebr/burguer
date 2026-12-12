# Chaves Burguer — Jogo da Velha Premiado

Jogo da velha promocional da **Chaves Burguer**, desenvolvido em HTML, CSS e JavaScript puro. O cliente informa seu nome e Instagram, joga contra a inteligência artificial e pode receber um cupom promocional conforme o resultado.

## Funcionalidades

- Cadastro do jogador com nome e Instagram.
- Jogo da velha contra uma inteligência artificial.
- Quatro opções de dificuldade: fácil, médio, difícil e aleatório entre médio e difícil.
- Premiação configurável:
  - Vitória: desconto padrão de 30%.
  - Empate: desconto padrão de 10% no combo promocional.
  - Derrota: não gera cupom.
- Geração de código individual para cada cupom.
- Comprovante do cupom com QR Code, data de emissão e validade.
- Atalho para enviar o resultado ou iniciar um pedido pelo WhatsApp.
- Opção para copiar o código do cupom.
- Painel administrativo com estatísticas, histórico e configurações.
- Exportação do histórico em CSV.
- Efeitos sonoros e vibração em dispositivos compatíveis.
- Armazenamento local das configurações, estatísticas e histórico no navegador.

## Tecnologias

- HTML5
- CSS3
- JavaScript (sem framework)
- Google Fonts
- Serviço externo para geração do QR Code

## Como executar

### Localmente

1. Baixe ou clone este repositório.
2. Abra o arquivo `index.html` em um navegador.
3. Para testar a experiência como um site publicado, utilize um servidor local simples ou o GitHub Pages.

### Publicar com GitHub Pages

1. Acesse as configurações do repositório no GitHub.
2. Entre em **Pages**.
3. Em **Build and deployment**, selecione **Deploy from a branch**.
4. Escolha a branch principal (por exemplo, `main`) e a pasta `/ (root)`.
5. Salve e aguarde a publicação.
6. Acesse o endereço informado pelo GitHub Pages.

O arquivo principal do projeto deve estar na raiz do repositório e se chamar `index.html`.

## Configurações administrativas

O painel é aberto pelo botão de engrenagem no cabeçalho. Na versão atual, a senha administrativa definida no código é:

`2468`

**Altere essa senha antes de divulgar o projeto.** Procure a constante `ADMIN_PASSWORD` no JavaScript.

Pelo painel é possível configurar:

- Número de WhatsApp com DDI e DDD, somente números.
- Nome do combo promocional.
- Percentual de desconto por vitória.
- Percentual de desconto por empate.
- Validade dos cupons em dias.
- Dificuldade da inteligência artificial.

O número de WhatsApp inicial e os percentuais padrão estão definidos em `DEFAULT_CONFIG`, no JavaScript. Confira e altere esses dados para os dados reais da hamburgueria antes de publicar.

## Armazenamento e limitações importantes

O projeto é uma aplicação estática, executada no navegador. As configurações, estatísticas e o histórico são guardados no `localStorage` do navegador; os dados temporários do jogador são guardados no `sessionStorage`.

Isso significa que:

- Os registros não são automaticamente compartilhados entre celulares, computadores ou navegadores.
- Limpar os dados do navegador pode apagar configurações, estatísticas e histórico.
- O código do cupom é gerado no próprio navegador.
- A senha do painel é uma barreira visual, não uma proteção de segurança real.
- O histórico local não constitui um sistema central de validação ou controle de cupons.

**Para uso comercial com validação confiável**, controle de cupons usados e dados centralizados, será necessário integrar o jogo a um backend e a um banco de dados. Não utilize apenas o armazenamento local como prova de que um cupom é válido ou ainda não foi utilizado.

## Personalização

As principais configurações iniciais ficam no objeto `DEFAULT_CONFIG`, no JavaScript:

- `phone`: WhatsApp da hamburgueria.
- `combo`: nome do combo promocional.
- `win`: desconto para vitória.
- `draw`: desconto para empate.
- `expiry`: validade do cupom em dias.
- `difficulty`: dificuldade inicial da inteligência artificial.

As cores, fontes, espaçamentos e demais estilos podem ser ajustados no bloco `:root` e nas regras CSS do arquivo `index.html`.

## Estrutura do projeto

```text
line/
├── index.html
└── README.md
```

## Licença

Nenhuma licença específica foi definida neste repositório. Se o projeto for distribuído ou reutilizado por terceiros, defina uma licença e os termos de uso desejados.
