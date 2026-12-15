# 🎲 Rolador de Dados

Rolador de dados para RPG no celular: calculadora de expressões, fichas de personagens
e monstros com imagem e rolagens com nome, 10 temas de cores. Funciona offline.

**Abrir no celular:** https://fabricio1974.github.io/rolador-de-dados/

**Ficha de Personagem** (app irmão, na pasta `ficha/`): https://fabricio1974.github.io/rolador-de-dados/ficha/
— também abre pelo menu ☰ do Rolador → Ficha de Personagem (no site e no APK).

**Modo roguelike** (Ficha → menu ⋮ → Configurações, por personagem): bênçãos permanentes de campanha com nome à escolha (Têmperas, Brasas...), cada uma com usos e recarga (descanso curto, longo ou nunca), e Cicatrizes. Aparecem no topo da página Ações; as que gastam Ação, Ação Bônus ou Reação entram também nessas listas. Os descansos recarregam e o Exportar leva tudo junto.

**Sincronizar com o Mestre** (Configurações, por personagem): põe a ficha online num código (Supabase, tabela `rpg_fichas`, acesso só por funções `rpg_ficha_*`). O app confere a cada 4 s: o que o Mestre muda aparece sozinho, as edições do jogador sobem em ~1 s, e as escolhas que o Mestre oferece aparecem como botões numa caixa no rodapé. Sem internet continua tudo no aparelho.

## Notação

| Expressão | Significado |
|---|---|
| `2d12` | rola 2 dados de 12 faces e soma |
| `1d20+5` | soma/subtrai dados e constantes |
| `3×(3d6)` | **parênteses = repetir**: rola `3d6` três vezes, de forma independente (9 dados), e soma. O resultado mostra uma linha por repetição, com o valor de cada uma (`6×(4d6kh3)` = os 6 atributos) |
| `3×[3d6]` | **colchetes = multiplicar**: rola `3d6` uma vez (3 dados) e multiplica o resultado por 3 |
| `2×(1d8+2×[1d4])` | parênteses e colchetes podem ser aninhados |
| `4d6×3d4` ou `4d6×[3d4]` | **dado vezes dado**: rola os dois e multiplica o resultado do primeiro pelo do segundo (o resultado mostra `17 × 7 → 119`) |
| `4d6×(3d4)` | o resultado do **primeiro dado diz quantas vezes** o segundo é rolado (cada vez de forma independente) |
| `2d20kh1` / `2d20kl1` | mantém o maior / menor dado (vantagem / desvantagem). `4d6kh3` descarta o menor |
| `Acerto: 1d20+5; Dano: 1d8+3` | **várias partes** de uma vez, cada uma com seu nome |

Se uma parte com d20 tirar **20 natural**, as partes seguintes sem d20 (o dano) rolam com
**o dobro de dados** (regra de crítico de 2024; os modificadores não dobram).
Duas ou mais partes de dano seguidas (ex.: `Acerto: 1d20+5; Dano: 1d8+3; Fogo: 1d6`)
ganham uma linha **Total** com a soma delas.
Rolagens em partes mostram no topo um **resumo** que fica sempre à vista
(ex.: `Acerto 25 · Dano 19`, com o dano já somado); o histórico usa o mesmo resumo.

## Telas

Barra de cima com o menu **☰** e seis abas só com ícones:
**Simples · Avançado · Favoritos · Histórico · Fichas · Combate**.

- **Simples**: dados em blocos coloridos (d100, d20, d12, d10 / d8, d6, d4, d3, d2), números e − +.
  Tocar no mesmo dado de novo aumenta a quantidade (d6 → 2d6). Embaixo, a barra **ROLAR**
  com ⊗ (limpar) e ♥ (salvar nos favoritos). ROLAR com o visor vazio repete a última rolagem.
  Segurar o **⌫** apaga a expressão inteira (com DESFAZER). A linha **mín · média · máx** fica
  acima da expressão, com altura fixa, para a expressão não pular enquanto você digita.
- **Painel da direita (rolagens salvas)**: toque na abinha da borda direita ou puxe da borda para a
  esquerda; aparecem os favoritos (por grupo) e as rolagens recentes. Um toque rola na hora.
- **Avançado**: dN (dado de qualquer tamanho), Vant/Desv, parênteses, colchetes, ×, kh/kl e
  `:`/`;` para rolagens em partes.
- **Favoritos**: agrupados por **Grupo** (ex.: o nome do personagem), cada um com um quadradinho
  na cor do primeiro dado. Toque para rolar; a setinha ▾ abre Editar / Copiar / Apagar; o botão
  redondo **+** cria um favorito. Os grupos abrem e fecham.
- **Histórico**: as últimas 50 rolagens por dia (Hoje, Ontem...), com a hora e o resultado.
- **Menu ☰**: Configurações (temas, fundo, opções), Vibração, Exportar/Importar backup,
  Compartilhar, Ajuda (notação) e Sobre.
- **Fichas** (botão **+** cria): personagens e monstros (em grupos separados), com imagem (da galeria ou câmera,
  recortada na hora: arraste, aproxime com dois dedos ou a barra, gire; **Ajustar** refaz o recorte),
  CA, PV e modo Normal/Vantagem/Desvantagem para os botões de rolagem com nome.
  Já vem com 10 monstros do SRD 5.2.1 (D&D 2024), do ND 1/4 ao 21.
  - **PV**: digite a quantidade e toque em **Dano**, **Cura** ou **Temp** (PV temporários:
    o dano gasta eles primeiro e eles não se somam, fica o maior). Avisa o teste de
    Concentração, a chegada a 0 PV e o dano massivo.
  - **Condições** (regras 2024): toque em **+ Condição** para marcar Caído, Envenenado,
    Concentrando etc.; o efeito de cada uma aparece logo abaixo como lembrete, e um toque
    no ✕ tira. **Exaustão** tem níveis (− / +) e já desconta −2 por nível de todo d20 rolado
    pela ficha.
  - **Alvo CA/CD** (ao lado de "Rolagens"): digite a CA do alvo (ou a CD da salvaguarda) e o
    resultado mostra **ACERTOU/ERROU** ou **PASSOU/FALHOU**. Em ataques, 20 natural sempre acerta
    e 1 natural sempre erra; em testes e salvaguardas vale só o total (regras 2024). O dano de
    um ataque que errou fica riscado no resumo.
  - **Salvaguardas contra a morte** (personagem com 0 PV): quadradinhos de 3 sucessos e 3 falhas
    e o botão **Rolar 1d20** (regras 2024: 10+ é sucesso, 1 natural = duas falhas, 20 natural =
    volta com 1 PV; três sucessos = Estável, três falhas = morte). Dano com 0 PV já marca uma falha;
    qualquer cura zera as contas e tira o Inconsciente.
  - **Usos e descanso** (embaixo das rolagens): espaços de magia, Fúria, Dados de Vida, Resistência
    Lendária, "Recarga 5–6"... viram quadradinhos (toque num cheio para gastar, num vazio para
    recuperar). Cadastre no lápis, em **Usos e recargas** (nome, quantos e quando voltam).
    Recarga X–6 tem um botão que rola 1d6. **Descanso curto** devolve os usos de descanso curto e
    as recargas; **Descanso longo** também enche os PV, acaba com os PV temporários e tira 1 de
    Exaustão (precisa ter pelo menos 1 PV).
  - Condições que mudam os ataques (Envenenado, Caído, Cego, Contido, Invisível...) marcam com
    tracejado o modo sugerido (Vantagem/Desvantagem) e explicam o porquê; você decide se usa.
  - O resultado aparece embaixo, com o resumo no topo; a setinha recolhe os detalhes para
    os botões ficarem à vista (e o app lembra se você deixou recolhido).
- **Combate**: a ordem de iniciativa da mesa.
  - **Adicionar** escolhe personagens e monstros. O mesmo monstro pode entrar várias vezes
    (Guerreiro Goblin 1, 2, 3), cada um com seus PV e condições; personagens entram uma vez e
    usam os PV da própria ficha.
  - **Começar combate** rola a Iniciativa de quem falta (a rolagem "Iniciativa" da ficha, ou
    1d20) e abre a rodada 1. Cópias do mesmo monstro rolam uma vez só e ficam com o mesmo número
    (regra 2024). Invisível rola com Vantagem; Incapacitado, Envenenado etc., com Desvantagem.
  - **Próximo turno** (botão grande embaixo) passa a vez e conta as rodadas; a seta ao lado
    volta um turno (e desfaz a recarga rolada sozinha no início daquela vez). Monstro com 0 PV perde a vez; personagem com 0 PV não.
  - Toque num combatente para abrir: Dano/Cura/Temp, iniciativa (digitar ou rolar), **Antes**
    para desempatar com o de cima, **Ficha e rolagens** (rolar ataques daquele combatente) e Tirar.
  - **Início do turno**: quando chega a vez de um monstro, as Recargas X–6 gastas rolam 1d6
    sozinhas e as Ações Lendárias voltam; um personagem com 0 PV é lembrado de rolar contra a morte.
    O cartão aberto mostra os usos e, a 0 PV, as salvaguardas contra a morte.
  - O combate fica salvo: dá para fechar o app e continuar depois. A aba mostra a rodada (R3).
- **Histórico** (relógio): as últimas 50 rolagens, separadas por dia (Hoje, Ontem...) e com a
  hora; um toque rola de novo, o ✕ tira uma, **Limpar** apaga tudo.
- **Favoritos** (estrela) e **Configurações** (engrenagem): aparência (tema e fundo), opções de
  rolagem e do celular, e **Seus dados** (quanto está guardado e o backup).
## Visual

Desde a versão 11, no estilo dos apps Android de dados (Material Design): barra de cima com
abas de ícones, dados em blocos coloridos de ponta a ponta, números sem fundo, barra ROLAR
larga, listas em cartões e menu lateral. Tema padrão **Material** com fundo **Ardósia**; os
outros temas (Espectro, Grafite, Índigo, Menta, Âmbar, Coral, Oceano, Aurora, Sakura, Areia) e
fundos (Preto, Carvão, Grafite) continuam em ☰ → Configurações. Quem vinha de uma versão
anterior passa uma vez para o visual novo.

## Ficha de Personagem (`ficha/`)

Ficha de D&D 2024 no estilo das fichas de 5ª edição para Android: fundo preto, cartões com
bordas coloridas e **cinco páginas que passam arrastando para o lado**:

- **Principal**: nome, classe e nível, Iniciativa, PV, Deslocamento, Dados de Vida, CA,
  Proficiência e os seis atributos (Valor, Modificador e Salvaguarda).
- **Perícias**: as 18 perícias por atributo; verde = proficiente, verde forte com ★ = especialista.
- **Ataques**: Proficiência, um atributo em destaque, uma rolagem rápida (ex.: Sorte 2d20) e as
  armas (nome, alcance, tipo, ataque e dano), com ✕ para tirar e **Nova** para criar.
- **Magias**: nível de conjurador, Ataque Mágico e CD; truques e magias por nível, com os
  espaços (3 / 3). Cinza = não preparada.
- **Detalhes**: classe, espécie e antecedente (▾ escolhe da lista), alinhamento, XP, o cartão
  **Características e Talentos**, proficiências, idiomas, equipamento, moedas (PL, PO, PE, PP, PC),
  personalidade, ideais, vínculos e defeitos.
- **Ações** (depois de Ataques): o que dá para fazer com **Ação**, **Ação Bônus** e **Reação** — armas,
  magias preparadas pelo tempo de conjuração, características, poções do inventário (beber é Ação
  Bônus e já rola a cura) e as ações de todo mundo de 2024, com a regra de cada uma. No topo, o
  **Portento** do Adivinho (2d20 a cada descanso longo; toque marca como usado).
- **Equipamento** (em Detalhes): abas Armas, Armaduras, Mágicos, Consumíveis, Ferramentas e Diversos,
  com quantidade (− +), sintonização (até 3), itens da lista do SRD e anotações.
- **Galeria**: fotos e desenhos do personagem (ficam no IndexedDB do aparelho, reduzidas a 1600 px;
  não vão no arquivo exportado). Toque para ver em tela cheia e passar arrastando.

**Regras e opções do D&D 2024 em português** (`ficha/dados5e.js`, tradução não oficial do SRD 5.2.1,
CC-BY-4.0): as 12 classes com os 20 níveis e a subclasse do SRD, 339 magias, 9 espécies,
4 antecedentes, 19 talentos, 38 armas e 13 armaduras.

- **Subir de nível** (⋮), como nas fichas de Android: escolher a classe ou **Multiclasse** → **Pontos
  de Vida** (Atual / Próximo Nível, Máx., Média ou Rolar, Mod. CON e Bônus Extra) → nos níveis 4, 8,
  12, 16 e 19, **um ou dois atributos** (+2 ou +1/+1) ou **Escolher Talento** → subclasse no nível 3 →
  resumo do que mudou. Características, espaços de magia (completo, meio conjurador, Magia de Pacto
  e multiclasse) e proficiência são atualizados sozinhos, com Desfazer.
- **Nova arma** e **+ magia** abrem a lista (busca, filtro por classe e nível, texto completo da
  magia) ou uma personalizada. Truques ganham dados nos níveis 5, 11 e 17.
- **Classes**: tocar na classe edita as classes (multiclasse); num personagem novo, "Aplicar o nível 1"
  preenche salvaguardas, PV, características, proficiências e espaços.

- **Páginas sem fim**: depois da última página vem a primeira (e ao contrário); arrastar é feito
  pelo próprio app (as páginas giram numa roda), a rolagem vertical continua a do navegador.
- **Criador de Personagem** (pasta → Novo Personagem): espécie e linhagem, classe e antecedente →
  atributos (Personalizado, Padrão, Compra de Pontos 27 ou Rolar 4d6) → bônus do antecedente →
  perícias → PV do primeiro nível, com Voltar/Próximo.
- **Diálogos de edição** como os do app de referência: Iniciativa, Deslocamento (5 tipos), Classe de
  Armadura (armadura, escudo, tipo, atributo adicional, lista de armaduras), atributos e salvaguardas,
  perícia, Dados de Vida, Ataque Mágico/CD e **recursos de classe** (caixa da direita em Ataques).
- **Fonte Roboto** junto com o app (`ficha/fontes/`, licença Apache 2.0): fica igual em qualquer
  aparelho, mesmo sem internet.

**Fora do SRD**: o **Adivinho** (Mago, Livro do Jogador 2024) entra como resumo próprio em português
(`ficha/dados/subclasses_extra.json`), conferido nos dados do 5e.tools (fonte XPHB) — não é tradução
literal do livro.

Os JSON traduzidos ficam em `ficha/dados/`; depois de mudar algum, rode
`node scripts/montar-dados5e.js` para gerar o `ficha/dados5e.js`.

**Tocar rola** (atributo, salvaguarda, perícia, iniciativa, arma: ataque e dano juntos, com

**Tocar rola** (atributo, salvaguarda, perícia, iniciativa, arma: ataque e dano juntos, com
crítico de 2024) e **segurar abre a edição**. A barra de cima tem a pasta (trocar/criar
personagens), a lixeira e o menu ⋮ (Subir de nível, Descanso curto/longo, Exportar/Importar,
Restaurar personagem, Rolador de Dados, Ajuda e Sobre). Os dados rolam com o mesmo parser do
Rolador (`../js/logica.js`). Na primeira vez vem a Pandora (Maga nível 2) de exemplo.

```
ficha/index.html  estrutura
ficha/ficha.css   visual
ficha/regras.js   funções PURAS: modificadores, proficiência, perícias, ataques, magias, descansos,
                  multiclasse, espaços de magia, aumento de atributos
ficha/dados5e.js  regras e opções do SRD 5.2.1 em português (gerado de ficha/dados/*.json)
ficha/app.js      a interface: páginas, toques, rolagens, edição; salva no localStorage (ficha.*)
ficha/listas.js   listas para escolher: magias, armas, talentos, espécies, antecedentes
ficha/subir.js    diálogos no estilo Android, subir de nível, classes e Dados de Vida
ficha/galeria.js  página Galeria (fotos no IndexedDB)
ficha/inicio.js   começa o app (carrega por último)
ficha/testes.js   testes da lógica (node ficha/testes.js)
```

## Organização do código

```
index.html        estrutura da página (só HTML)
css/estilo.css    visual; as cores são variáveis trocadas pelo tema
js/logica.js      funções PURAS: parser, rolagem, crítico, estatísticas, teclado
js/temas.js       os 10 temas de cores e os 3 tons de fundo
js/monstros.js    os 10 monstros padrão
js/app.js         a interface: liga botões, desenha telas, salva no localStorage
testes.js         testes da lógica e dos dados (node testes.js)
```

`logica.js`, `temas.js` e `monstros.js` não mexem na tela, por isso o `testes.js` consegue
testá-los no Node. O GitHub roda os testes a cada push (aba **Actions**).

## APK (Android)

O app vira APK com o [Capacitor](https://capacitorjs.com): o mesmo HTML/CSS/JS dentro de um
aplicativo Android, com vibração, compartilhar e backup usando os recursos do celular.

```
npm install
npm run build                 # copia index.html, css/, js/ e icones/ para www/
npx cap sync android          # leva www/ e os plugins para o projeto android/
cd android && gradle assembleRelease
```

Para assinar, defina `ROLADOR_KEYSTORE` (caminho do `.jks`) e `ROLADOR_KEYSTORE_SENHA`. Use
**sempre a mesma chave**: o Android só instala uma atualização assinada com a chave da versão
instalada. A chave **não** vai para o repositório. A cada APK novo, aumente `versionCode` e
`versionName` em `android/app/build.gradle` (igual à `VERSAO` de `js/app.js`).

### APK automático (GitHub Actions)

A cada push na `main` que mexe no app, o fluxo **APK** (`.github/workflows/apk.yml`) roda os
testes, compila o APK assinado e publica em **Releases** como `vNN` (o número vem da `VERSAO`
de `js/app.js`; o `versionCode` do Android também). O app instalado confere essa página ao
abrir (no máximo a cada 12 h) e mostra **"Versão NN disponível · BAIXAR"**; também dá para
conferir em ☰ → Verificar atualização.

Precisa de dois segredos em **Settings → Secrets and variables → Actions**:
`ROLADOR_KEYSTORE_BASE64` (o `rolador.jks` em base64) e `ROLADOR_KEYSTORE_SENHA`.
Sem eles o fluxo passa, mas não assina nem publica.

## Dados salvos

Tudo fica no `localStorage` do navegador, só no aparelho (`rolador.config`, `.historico`,
`.favoritos`, `.fichas` e, desde a versão 6, `.combate`). Em **Configurações → Seus dados** dá para
exportar e importar um backup (`.json`). Desde a versão 7 o backup leva também o combate em
andamento e o histórico; backups antigos continuam abrindo (entram com o combate vazio).
