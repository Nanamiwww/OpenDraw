# OpenDraw 2.0.0 · Manual ilustrado

## Primeiros passos e área de trabalho

<a id="guide-01"></a>

### Primeiro desenho

Use Windows 10/11 x64 e Microsoft Edge WebView2. Extraia todo o pacote e execute `OpenDraw.exe`. As associações podem ser configuradas depois. Os clientes de IA usam a edição MCP. Os orbitais locais exigem `OpenDraw-3D` e `OpenDraw-xTB`.

![① Estrutura　② Mais　③ Painel de nomenclatura　④ Propriedades　⑤ Estilo do documento　⑥ ±](figs/pt/overview.webp)

Abra `aspirin.chemdoc` com `Ctrl+O`. Pressione `V` e clique duas vezes em uma ligação para selecionar a molécula. Compare os nomes em chinês e inglês em ③ e confira a fórmula C₉H₈O₄ em ④. Salve uma cópia de trabalho com `Ctrl+Shift+S`.

#### Escolha uma tarefa

- [Setas e condições](#guide-17) → [Rotas de várias etapas](#guide-62) → [Estilos de periódicos](#guide-22) → [Exportar figuras](#guide-34)
- [Colchetes, orbitais e formas](#guide-60) → [Cor, grupos e escala](#guide-61)
- [Comparar os dois nomes](#guide-24) → [Registros e campos](#guide-31) → [Trocar estruturas](#guide-35)
- [Busca por subestrutura](#guide-43) → [Esqueleto comum e grupos R](#guide-45) → [Balanceamento e rendimento](#guide-47)
- [Prever deslocamentos de RMN](#guide-49) → [Medir e exportar picos](#guide-50) → [Padrão isotópico](#guide-52)
- [Conectar um cliente MCP](#guide-39) → [Nomenclatura em lote](#guide-40)

- **Primeiros passos e área de trabalho**　[Personalizar área de trabalho](#guide-89)
- **Importação e bibliotecas locais**　[Extrair estrutura da imagem](#guide-75) · [Biblioteca local de compostos](#guide-76) · [Biblioteca local de reações](#guide-99)
- **Desenho e edição de estruturas**　[Unidades de repetição](#guide-79) · [Edição precisa](#guide-91) · [Quiralidade axial, helicoidal e planar](#guide-92) · [Design de polímeros](#guide-94)
- **Texto, layout e estilos**　[Inclinar uma estrutura na página](#guide-55) · [Organizar estruturas em grade](#guide-56) · [Gerenciar guias](#guide-78) · [Layouts alternativos](#guide-90) · [Uniformizar estilo da figura](#guide-93)
- **Nomenclatura química**　[Localizadores e grupos](#guide-77)
- **Propriedades, registros e séries**　[Calcular por proporção](#guide-64) · [Tabela de substituintes](#guide-65) · [Alinhar e comparar esqueletos](#guide-66) · [Fichas de compostos](#guide-70) · [Enumeração e filtragem](#guide-80) · [Diferenças estruturais](#guide-95) · [Dados dos átomos](#guide-96) · [Séries de compostos](#guide-97) · [Exportar figuras e tabelas de uma série](#guide-98)
- **Reações, rotas e estequiometria**　[Verificar rota de reação](#guide-67) · [Quantidades por etapa](#guide-81) · [Distribuição e comparação de rotas](#guide-100)
- **RMN e espectrometria de massas**　[Espectros medidos](#guide-71) · [Desdobramento de primeira ordem](#guide-72) · [Simulação de spin](#guide-84) · [Comparar espectros de RMN](#guide-101)
- **Propriedades em solução e fotofísica**　[Dissociação e partição](#guide-73) · [Emissão e cromaticidade](#guide-85) · [Ajuste de tempos de vida](#guide-86) · [Rendimento quântico relativo](#guide-87) · [Stern–Volmer](#guide-88) · [Prever pKₐ, log S e estrutura fina isotópica](#guide-102) · [Atribuir espectros](#guide-103)
- **Confôrmeros 3D e química computacional**　[Confôrmeros 3D](#guide-74) · [Orbitais moleculares](#guide-83) · [Gaussian e ORCA](#guide-104)
- **Exportação, Office e MCP**　[Exportar ZIP](#guide-68) · [Histórico local](#guide-69) · [Comparar após reabrir](#guide-82) · [Salvar cópia compatível](#guide-105)

> [!TIP]
> Reabra o manual em **Ajuda → Manual ilustrado…**. Pesquise no texto e clique nas figuras para ampliá-las. Veja também [Abas, idioma e aparência](#guide-53) e [Atualizações](#guide-54).

<a id="guide-02"></a>

### Desenhar anisol

Crie um desenho com `Ctrl+N`. Trace uma ligação e transforme a extremidade livre em um grupo metoxi.

1. Em uma área vazia, pressione `B` e clique para inserir o benzeno. Confira se o anel de seis membros tem três ligações duplas alternadas.
2. Volte à área vazia e pressione `1` para escolher a ligação simples. Clique em um vértice à direita do anel para estender a ligação para fora.

![① B → 1　② Enter → OMe](figs/anisole.webp)

![COc1ccccc1](figs/anisole2.webp)
3. Aponte para a **extremidade externa** e digite `Enter` → `OMe` → `Enter`. O metil deve ligar-se ao anel pelo oxigênio. Se OMe substituir um átomo do anel, desfaça com `Ctrl+Z` e repita na ponta livre.
4. Pressione `V` e clique duas vezes em uma ligação do anel. Confira C₇H₈O à direita. **Estrutura → Grupos abreviados → Expandir abreviações** mostra a ligação O–C. Use `Ctrl+Z` para restaurar a abreviação.

> [!TIP]
> Se `B` inserir Br, o ponteiro estava sobre um átomo. Desfaça e vá para uma área vazia.

#### Conferir o nome chinês

Selecione a molécula inteira, clique com o botão direito no espaço vazio da seleção e escolha **Gerar nome em chinês**. Confira **甲氧基苯** (metoxibenzeno) sob a estrutura e `COc1ccccc1` em **Dados químicos**.

<a id="guide-03"></a>

### Nomear uma estrutura

![① Gerar nome em chinês　② Gerar nome em inglês　③ Mais opções de nomenclatura　④ Painel de nomenclatura](figs/pt/context.webp)

1. Pressione `V`. Clique duas vezes em uma ligação ou arraste um retângulo ao redor da estrutura. Clique com o botão direito **no espaço vazio da seleção**. Sobre a ligação, abre-se o menu de edição dela.
2. Escolha ① **Gerar nome em chinês** / ② **Gerar nome em inglês**. O nome aparece abaixo da estrutura. Para ter os dois nomes, selecione de novo a estrutura e execute o outro comando.
3. Pressione `Ctrl+K` para comparar os nomes antes de inserir. Sem seleção, toda a área de desenho é examinada.

#### Consultar um nome específico

- Selecione um único componente carregado completo e escolha ③ **Mais opções de nomenclatura → Ver nomes dos íons…**. Em um íon complexo, inclua todos os ligantes ligados ao centro.
- Para uma estrutura bioquímica compatível, escolha **Mais opções de nomenclatura → Ver nomes bioquímicos…** e depois **Copiar nome em chinês** / **Copiar nome em inglês**. Para inserir o nome, mude o método de nomenclatura em ④. Veja [Açúcares, peptídeos e nucleosídeos](#guide-27) e [Quando falta um nome](#guide-28).

> [!TIP]
> Todos os comandos também estão em **Estrutura**. Antes de nomear um sal, agrupe o componente principal e os contraíons em um registro e confira as cargas e a proporção. Veja [Sais e agrupamento](#guide-32).

<a id="guide-04"></a>

### Arquivos e abas

![① Abrir…　② Histórico e recuperação　③ Importar　④ Biblioteca local　⑤ Exportar…　⑥ Preferências…](figs/pt/file.webp)

1. Pressione `Ctrl+O` e mantenha Ctrl pressionado para selecionar `aspirin.chemdoc` e `figure-text.chemdoc`. Cada arquivo abre em uma guia.
2. Em `figure-text`, use `Ctrl+Shift+S` para salvar como `route-practice.chemdoc`. Passe o mouse sobre a guia para verificar o caminho completo. `Ctrl+S` passa a salvar nesse arquivo.
3. Edite o texto. Um ponto indica alterações até salvar com `Ctrl+S`. Avance com `Ctrl+Tab` e volte com `Ctrl+Shift+Tab`. Cada guia mantém seleção, visualização e histórico.

| Tarefa | Procedimento |
| --- | --- |
| Novo | `Ctrl+N` ou +. Com o foco nas guias, use ←/→ ou Home/End para ir às extremidades. Até 32 por janela comum. |
| Ctrl+Shift+L | Localize um arquivo. Arraste as guias para reorganizá-las. Veja [Abas, idioma e aparência](#guide-53). |
| Arquivo → Arquivos recentes | Oito arquivos. As guias abertas mantêm as edições. Somente leitura. Ctrl+S pode pedir um destino. “Limpar a lista de recentes e as permissões de leitura anteriores” mantém os arquivos em disco. |
| Arrastar arquivos | Solte vários arquivos na janela comum para abri-los separadamente. |
| Arquivo → Importar → Importar para a tela… | Ative a guia de destino. O conteúdo permanece selecionado para ser movido. Desfaça com `Ctrl+Z`. |
| Fechar aba | ×, clique do meio ou `Ctrl+W`. Delete também funciona com foco na guia. Ao fechar a última, fica uma tela em branco. |
| Arquivo → Sair | Ao sair, decida se deseja salvar cada guia alterada. Se cancelar ou se a gravação falhar, a janela permanece aberta. |

`Ctrl+S` salva apenas a guia atual. Após abrir MOL, SDF ou SMILES, escolha o caminho ao salvar pela primeira vez. Mesmo após exportar com `Ctrl+E`, salve o `.chemdoc` com estruturas, estilos, textos, setas, registros e verificações de importação.

Se o arquivo em disco mudou ou foi excluído, escolha **Salvar uma cópia**, dê outro nome e compare as versões. Não é possível sobrescrever a origem de outra guia.

<a id="guide-05"></a>

### Recuperação e aplicativos padrão

1. Se o WebView2 fechar inesperadamente, clique em **Tentar novamente** para reiniciar o OpenDraw. Em uma janela de desenho normal, escolha **Arquivo → Histórico e recuperação → Recuperar desenhos não salvos…** ou clique em **Ver…** no aviso de inicialização.
2. Confira o horário, a miniatura e a contagem de átomos, textos e setas. **Fechado sem salvar** inclui desenhos descartados de propósito. Se aparecer **Pode estar aberto em outra janela**, verifique primeiro a janela original.
3. **Restaurar** abre uma cópia não salva em outra aba. Confira as últimas alterações e salve com outro nome usando `Ctrl+Shift+S`. Para objetos do Office, confira também a última versão gravada no Word ou PowerPoint.
4. Após verificar a cópia, use **Excluir** para remover apenas uma. **Excluir outros backups** informa a quantidade e, após confirmação, exclui todas as cópias fora de uso.

As alterações atualizam a cópia local. Após cerca de mais 10 minutos de edição, começa uma nova cópia. A retenção normal é de 30 dias, com até 20 cópias no total e 6 por sessão de um documento. As cópias ativas são protegidas. Salvar remove a cópia automática correspondente. Uma falha pode causar a perda das últimas alterações. Se o backup falhar, salve imediatamente um novo arquivo nativo e confira o resultado. Se faltar espaço, a cópia anterior é mantida sem as últimas alterações.

#### Definir aplicativos padrão

![① Formato　② Definir aplicativos padrão　③ Verificar novamente](figs/pt/files.webp)

Abra **Arquivo → Preferências… → Aplicativos padrão…**. A opção `.chemdoc` vem marcada. Também é possível selecionar MOL (`.mol`), SDF (`.sdf`, `.sd`), SMILES (`.smi`, `.smiles`). Clique em **Definir aplicativos padrão**. Se as configurações do Windows abrirem, escolha OpenDraw. Volte, clique em **Verificar novamente** e confira **Abre com este aplicativo** em cada linha.

Expanda **OpenDraw não aparece na lista?** para registrar o aplicativo para todos. A conta conectada precisa de permissões de administrador e o OpenDraw deve estar em uma pasta local protegida. Confirme o aplicativo padrão no Windows. O aviso inicial pode ser fechado. Ative a edição por clique duplo no Office à parte em [Editar no Word ou PowerPoint](#guide-37).

<a id="guide-53"></a>

### Abas, idioma e aparência

![Buscar arquivo aberto](figs/pt/switcher.webp)

![Idioma da interface](figs/pt/languages.webp)

#### Editar vários desenhos

- Pressione `Ctrl+Shift+L` e digite parte do nome ou caminho. Selecione com ↑ ou ↓. Enter abre e Esc cancela. Uma marca indica o arquivo atual e um ponto as alterações não salvas.
- Arraste as abas ou dê foco a uma delas e use `Ctrl+Shift+←` ou `Ctrl+Shift+→`. Role a barra se faltar espaço. Clique com o botão do meio para fechar.
- Para adicionar estruturas em **Arquivo**, alternar e salvar, veja [Arquivos e abas](#guide-04).

#### Idioma da interface

Em **Exibir → Idioma da interface / Language…** clique em um idioma. Menus, painéis e manual integrado mudam juntos. A escolha fica salva.

Os nomes dos compostos continuam disponíveis em chinês e inglês. Textos do desenho, nomes de arquivos e de modelos pessoais e campos dos registros são preservados.

Em `OpenDraw-Manual.html`, a navegação muda texto, legendas e capturas. Todos os capítulos estão em dez idiomas.

Na primeira abertura, usa-se o primeiro idioma compatível da lista do sistema ou, na falta dele, o inglês. A escolha manual tem prioridade.

#### Preferências

Use `Ctrl+,` ou **Arquivo → Preferências…** para idioma, atalhos de átomos e **Minhas abreviações**. Na janela independente também é possível configurar aplicativos padrão e edição por clique duplo no Word / PPT.

O modo claro é o padrão. Ative **Modo escuro** aqui ou em **Exibir**. Marque **Manter a tela de desenho branca** para conferir as cores no branco. Cópia, impressão e exportação mantêm as cores originais.

<a id="guide-54"></a>

### Atualizações

Na janela normal de desenho abra **Ajuda → Atualização…**. A versão atual aparece abaixo do título.

![① Modo de atualização　② Verificar agora　③ Atualizações e privacidade](figs/pt/updater.webp)

| ① Modo de atualização | Funcionamento |
| --- | --- |
| Somente manual | Padrão. Use ② para consultar as versões estáveis do GitHub. Se houver uma nova, escolha **Baixar atualização**. |
| Verificar e avisar automaticamente | Verifica uma vez por dia com o programa aberto. Ao receber o aviso, decida se quer baixar. |
| Baixar e instalar ao sair | Baixa e verifica a atualização. É possível cancelar a instalação aqui antes de sair. |

1. Quando estiver pronta, salve os desenhos e feche as outras janelas do OpenDraw, os editores integrados ao Office e os servidores MCP.
2. Saia normalmente. Após a instalação, reabra na pasta original e confira a versão.
3. Se os arquivos mudaram ou falta o manifesto assinado, abra **Versões**. Extraia o pacote completo em outra pasta vazia. Guarde os originais e os desenhos.

Veja em ③ o uso da rede. A consulta omite estruturas, nomes e caminhos locais. A instalação automática aceita pacotes assinados da mesma edição e guarda uma cópia da versão anterior.

<a id="guide-89"></a>

### Personalizar área de trabalho

![① Área de trabalho　② Barra de ferramentas　③ Localizar comando　④ Atalho adicional　⑤ Aplicar](figs/pt/guide-workspace.webp)

1. Abra **Exibir → Área de trabalho → Personalizar área de trabalho…**. Em ① escolha Desenho, Síntese, Análise ou Publicação. Configure o painel, a roda e o botão do meio.

2. ② mostra a barra. Pesquise em ③ e marque as ferramentas. Clique no × para remover. Escolha um atalho livre em ④ e clique em ⑤. Use **Restaurar padrões** para redefinir.

## Importação e bibliotecas locais

<a id="guide-06"></a>

### Importar estruturas

Abra com `Ctrl+O` ou acrescente ao desenho com **Arquivo → Importar → Importar para a tela…**. Ambos aceitam `.chemdoc`, MOL, SDF / SD, SMI / SMILES, RXN, `.inchi` e `.txt` com SMILES ou InChI. Veja também [Importar SMILES de reação e arquivos RXN](#guide-57) e [Abrir e verificar arquivos do ChemDraw](#guide-58). No computador, o limite por arquivo lido ou documento nativo salvo é de 64 MiB. Em caso de erro de codificação, salve no aplicativo de origem em UTF-8 ou UTF-16 com BOM. Guarde o original para conferir eventuais perdas.

![① SMILES / InChI　② Ajuda de entrada　③ Importar](figs/pt/import.webp)

**Importar dois compostos.** Em uma página em branco, pressione `Ctrl+I` ou escolha **Arquivo → Importar → Importar SMILES ou InChI…**. Cole as duas linhas e clique em **Importar**.

```text
CCO EtOH-01
CC(=O)Oc1ccccc1C(=O)O ASA-01
```

Comece cada linha com a estrutura, seguida opcionalmente por espaço e nome do registro. `Shift+Enter` insere uma linha e `Enter` confirma. `@`, `@@`, `/`, `\` indicam a estereoquímica. O RDKit gera as coordenadas 2D localmente. Selecione toda a segunda estrutura e confira `ASA-01` e C₉H₈O₄ à direita. Corrija as linhas inválidas e tente de novo. Aguarde se o mecanismo ainda estiver carregando.

**InChI padrão.** Teste o etanol separadamente com `InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3`. Um por linha, até 64 por lote e 32.768 caracteres por linha. Cada estrutura é reconstruída e verificada offline. Se uma falhar, nenhuma será adicionada. Corrija as linhas indicadas. A InChIKey não substitui o identificador. A normalização pode alterar o desenho e a posição dos prótons.

**MOL e SDF.** Há suporte para V2000 e V3000. Uma tabela de conexões MOL pode conter vários íons de um sal. A leitura do SDF preserva nomes e campos dos registros válidos. Os ignorados ficam fora do desenho. **Detalhes** informa número original, nome disponível e motivo dos 8 primeiros. Se o único registro falhar, o desenho permanece intacto.

Átomos e ligações de consulta, mapeamentos de reação, grupos S complexos e atributos incompatíveis podem impedir a importação MOL/SDF. Exporte uma cópia 2D definida com cargas, H explícitos, isótopos, cunhas e geometria das duplas. Imagens não abrem como estruturas. Arquivos ChemDraw `.cdx` e `.cdxml` abrem diretamente, veja [Abrir e verificar arquivos do ChemDraw](#guide-58).

<a id="guide-07"></a>

### Revisar a importação

![① A revisar　② Localizar na tela　③ Marcar como revisado](figs/pt/check.webp)
![Verificar estrutura](figs/pt/structure-check.webp)

1. Abra **Estrutura → Revisar importação…**. O número entre parênteses indica as pendências. Também é possível selecionar a estrutura sinalizada e clicar em **Detalhes** à direita. [Cópia 3D](#guide-117)
2. Em **A revisar**, leia a origem e a observação. **Localizar na tela** seleciona a estrutura. Compare com o arquivo ou um desenho conferido e corrija se necessário.
3. Reabra e clique em **Marcar como revisado** ou em **Revisado** à direita. Para rever, escolha **Todos → Marcar para revisão**. Apenas os 200 primeiros aparecem. **Marcar tudo como revisado** inclui também as pendências ocultas.

| Aviso | O que verificar |
| --- | --- |
| N–H inferido ou incerto | N ligado ao H, ordens de ligação aromáticas e tautômero. A fórmula não localiza H. |
| Projeção 3D | Confira cunhas e geometria das duplas. `Ctrl+Shift+K` organiza em 2D. Guarde o original 3D. |
| Grupo S incompleto | Átomos, conexões, unidades repetidas e abreviações. Exportar de novo não recupera os grupos. |
| Grupos mistos ou relativos | Confira se foram mantidos. AND / OR impede nome absoluto único, SMILES comum ou InChI padrão. Se um arquivo antigo perdeu os grupos, as cunhas podem ser lidas como absolutas. |

**Revisado** só altera o estado. Não move H, recupera grupos nem comprova a configuração.

Abra **Estrutura → Verificar estrutura** enquanto desenha. Clique no aviso para selecionar os objetos. Confira primeiro a valência e o número de hidrogênios. Examine sobreposições, comprimentos, ângulos e direção das cunhas. O balanço usa os coeficientes salvos ou 1 por padrão.

<a id="guide-08"></a>

### Buscar uma estrutura pelo nome

![① Nome　② Consultar o PubChem　③ Buscar e inserir](figs/pt/lookup.webp)

1. Pressione `Ctrl+Shift+N` para abrir **Buscar estrutura por nome…**. Em ①, digite um nome em chinês ou inglês, por exemplo `2-(乙酰氧基)苯甲酸`. Confira a prévia local e a fórmula e clique em ③. Se selecionar um nome no desenho antes de abrir a janela, ele será preenchido. Confira as ligações em cunha e as duplas com base em R/S e E/Z.
2. `aspirin` e `acetaminophen` funcionam sem internet. Ative ② para buscar nomes em inglês não reconhecidos ou números CAS como `50-78-2`. Em Dados, confira `PUBCHEM_COMPOUND_CID` e `PUBCHEM_IUPAC_NAME` do primeiro resultado do PubChem. Cancelar interrompe a consulta.
3. A entrada dá nome ao registro. Compare `3-cyanopyridine 1-oxide` e `pyridine-3-carbonitrile oxide`. A fórmula é a mesma. O oxigênio liga-se ao N do anel e ao da nitrila, respectivamente. Confira estereoquímica, sal e hidratação. `Ctrl+Z` desfaz a inserção.
4. Após editar, escolha um registro desatualizado. **Consultar novamente** atualiza o CID e o nome IUPAC disponível. **Remover dados desatualizados** apaga os nomes e identificadores obsoletos da consulta. Os nomes manuais e outros campos permanecem. Confira nomes manuais e títulos de origem incerta.
5. Experimente `Leu-D-Glu-L-aThr-D-Val-Leu` ou `cyclo-(Ala-Gly-)`. Em `ambo-Ala-Leu`, só a alanina apresenta ambas as configurações. A proporção não é especificada.

> [!WARNING]
> **Rede.** Os nomes em chinês são processados no computador. Só com ② ativado um nome em inglês não reconhecido ou número CAS pode ser enviado ao PubChem. Uma nova consulta por estrutura envia o SMILES atual. Para amostras confidenciais, desative ② e evite essa consulta.

<a id="guide-57"></a>

### Importar SMILES de reação e arquivos RXN

Abra `esterification.rsmi` com Ctrl+O ou insira uma reação por linha com Ctrl+I. Use `reagentes>agentes>produtos` e separe componentes com pontos. Sem agentes, escreva por exemplo `CCO>>CC=O`. A seta e as estruturas podem ser editadas separadamente.

Escreva várias etapas em uma linha como `A>agente>B>agente>C`. Etapas em linhas separadas são ligadas quando uma usa o produto de outra. Ambas são organizadas como [rota](#guide-62).

![① Mapeamento original　② Pares de átomos　③ Copiar SMILES da reação](figs/pt/rx-input.webp)

Escolha Análise → Análise de reações → Mapeamento de átomos. Veja os números originais em ①, confira os pares em ② e use ③ para copiar a reação para um desenho vazio.

Importe até 32 reações por vez com até 36 componentes por reação. Com mapeamento são aceitos até 84 átomos por lado. Cada número de 1 a 999 só pode ocorrer uma vez por lado. O .chemdoc mantém o mapeamento original. As fixações manuais valem para a sessão atual.

**Arquivos RXN** Abra, solte ou adicione um arquivo `.rxn` V2000 ou V3000 ou cole o texto `$RXN` na tela. Confira reagentes, produtos e agentes sobre a seta. O limite é 36 componentes no total e 2.048 átomos por função. Corrija na origem números repetidos ou acima de 999 e elementos incompatíveis. As marcas de centro de reação são descartadas.

Aceita MDL RDfile que contenha apenas reações. Consulte a [seção 67](#guide-96).  Use Ctrl+E e **Arquivo de reação RXN** para exportar uma etapa completa em modo automático, V2000 ou V3000. Para ajustar funções ou pares, exporte pela [janela de mapeamento](#guide-48). Salve em `.chemdoc` para manter textos, quantidades e diagramação.

<a id="guide-58"></a>

### Abrir e verificar arquivos do ChemDraw

Abra `aspirin.cdxml` com Ctrl+O. Arquivos binários `.cdx` são abertos da mesma forma. Pressione V e clique em ①. Verifique ② no painel direito. Auto coloca o traço curto dentro do anel benzênico. É possível escolher um lado ou centralizar a ligação da carbonila.

![① Ligação dupla do anel　② Posição da ligação dupla](figs/pt/cdxml.webp)

Estruturas, cunhas, textos, setas, cores, colchetes, formas, orbitais e ligações multicentro continuam editáveis. Abreviações com um ponto de ligação e tabela de conexões podem ser expandidas. As páginas ficam uma abaixo da outra. Um aviso indica o que foi simplificado ou omitido, como tabelas, espectros e imagens incorporadas. Compare com o original.

Salve o `.chemdoc` com Ctrl+Shift+S e exporte [CDXML ou CDX](#guide-82) com Ctrl+E. Confira os pares de átomos de cada etapa. Para conservar a numeração do mapeamento, salve também o SMILES da reação.

Ao exportar um fragmento em CDX ou CDXML, o programa recalcula os hidrogênios implícitos nos cortes e pode expandir uma abreviação isolada. Selecione a molécula inteira para manter todas as ligações e os rótulos originais.

Reabra no OpenDraw. Confira o espaçamento das ligações duplas, a ponta larga das cunhas cheias e tracejadas e as condições de cada seta. Mude um tempo e teste o outro formato. Se as coordenadas excederem o limite do CDX, use CDXML. Confira o layout e as ligações também no programa de destino.

Exporte registros SDF completos para preservar a declaração de solvato. Setas com uma cruz indicam ausência de reação. Se um rótulo divergir da estrutura, confira o número do átomo indicado no arquivo original.

<a id="guide-75"></a>

### Recuperar uma estrutura incorporada ou traçar um esqueleto de carbono

![① Original / Visualização　② Limiar de detecção　③ Elementos, conectividade e ordens de ligação verificados　④ Inserir estrutura](figs/pt/image-carbon.webp)

1. Abra `carbon-skeleton.png` em **Arquivo → Importar → Extrair estrutura da imagem**. Compare original e prévia em ①. Se necessário, delimite uma estrutura deixando margem branca e ajuste ②.
2. Confira o anel de seis membros e as três duplas alternadas. Marque ③ e clique em ④. Execute **Verificar estrutura** e confirme C₆H₆.
3. A estrutura incorporada em PNG ou SVG tem prioridade. O leitor de desenhos reconhece alguns símbolos químicos. Clique nos átomos e nas ligações da prévia para corrigir elementos e ordens de ligação. Recorte uma única estrutura em fundo branco sem cruzamentos ou ligações estereoquímicas.

> [!WARNING]
> Compare o resultado com a imagem original. Confira em especial as ligações em cunha, os heteroátomos e as cargas.

<a id="guide-76"></a>

### Biblioteca local de compostos

![① Adicionar estruturas do desenho　② SMARTS　③ Resultados da busca　④ Inserir estrutura](figs/pt/compound-library.webp)

1. Abra `series.chemdoc` e desmarque tudo. Em **Arquivo → Biblioteca local → Biblioteca local de compostos**, use ① para incluir as seis estruturas. Também pode adicionar arquivos e pastas locais, até 5.000 registros.
2. Escolha **Subestrutura**, digite `c1ccccc1` em ② e pesquise. Em ③ confira o anel e as posições de substituição. Verifique a estereoquímica à parte. **Estruturas semelhantes** ordena pela similaridade de impressões digitais de Morgan.
3. Ao clicar em ④, as coordenadas 2D são recriadas. O índice guarda identificadores, nomes e nomes de arquivo. Guarde os originais. Remover um registro mantém o arquivo de origem intacto. Verifique linhas `.smi` ignoradas por extensões incompatíveis e registros SDF incompletos antes de importar novamente.

<a id="guide-99"></a>

### Biblioteca local de reações

![① Equação de reação　② Prévia da estrutura　③ Adicionar à biblioteca](figs/pt/guide-catalog.webp)

1. Abra `allocation.chemdoc` e **Arquivo → Biblioteca local → Biblioteca local de reações → Adicionar do desenho**. Marque as etapas em ① e confira ②. Para incluir o texto das setas marque **Incluir condições da seta** antes de adicionar. Salve em ③. As alterações ficam no rascunho até clicar em ③. Use **Descartar alterações desta reação** para uma reação ou **Cancelar este lote** para descartar o lote todo.

2. Pesquise por reagente, agente ou produto. Use **Inserir reação** para reutilizar e **Salvar componentes** para salvar os componentes. **Exportar resultados…** salva todos os resultados em um ZIP. Restaure com **Importar arquivos…**.

## Desenho e edição de estruturas

<a id="guide-09"></a>

### Ferramentas e elementos

**Mais** no canto inferior esquerdo lista grupos e atalhos. Botões com triângulo lembram a última ferramenta. Clique no canto inferior direito, use o botão direito ou segure por 0,4 s. Com foco, use `↓` ou `Alt+Enter`. Na tela, a barra de status indica a próxima ação. `F1` abre **Ajuda → Atalhos e controles**.

| Grupo | Ferramentas | Ações comuns |
| --- | --- | --- |
| Seleção | Selecionar / mover (retângulo), Laço, Borracha | `V` último modo de seleção, `E` apagar |
| Ligações | Ligação simples, Ligação dupla, Ligação tripla, Cunha cheia, Cunha hachurada | `1` · `2` · `3` · `W` · `H` |
| Outras ligações | Ligação dativa, Ligação hachurada paralela, Ligação ondulada, Ligação espessa, Ligação tracejada, Ligação dupla cruzada | Clique na ligação para alterá-la. |
| Cadeias e anéis | Cadeia carbônica, Anel benzênico, Ciclo-hexano, Ciclopentano, Modelos de estruturas | `Z` · `B` · `6` · `5` |
| Mais anéis | Ciclopropano, Ciclobutano, Ciclo-heptano, Ciclooctano, [cadeiras](#guide-10) | `4`, `7`, `8` por tamanho. Sobre a ligação, `V` funde um triângulo, `3` cria uma tripla. |
| Átomo | C, N, O, S, Cl · Mais elementos (F, Br, I, P, H, B, Tabela periódica) | Clique no vazio para inserir ou no átomo para trocar. Arraste a partir dele para unir por ligação simples. |
| Notas | Texto, Carga positiva, Carga negativa, Radical, Seta, Ligação de hidrogênio | `T` Texto, `A` Seta de reação |
| Gráficos | Formas e linhas, Colchetes, Mão livre, Aparência do anel, Orbitais, Símbolos químicos | [Colchetes, orbitais e formas](#guide-60) |

![Mais elementos → Tabela periódica](figs/pt/table.webp)

<a id="guide-10"></a>

### Atalhos sob o ponteiro

Exceto na edição em lote, aponte para o objeto ou para o espaço vazio para trocar de ferramenta. Em campos, edite o texto.

| Tecla | Vazio | Sobre um átomo | Sobre uma ligação |
| --- | --- | --- | --- |
| `1` `2` `3` | Simples, dupla, tripla | Simples · carbonila ou acetila · fenila | Simples, dupla, tripla |
| `4`–`8` | Anel desse tamanho | `4` Cunha cheia, `5` Cunha hachurada, `6` c-C₆H₁₁, `7` c-C₅H₉, `8` =CH₂ | Fundir esse anel |
| `9` / `0` | Cadeira, `9` esquerda acima, `0` direita acima | `9` duas metilas ou isopropila, `0` ligação simples rumo ao fechamento do anel | Fundir a cadeira em uma ligação simples |
| `A` | Seta de reação | Fenila | Fundir benzeno |
| `Z` | Cadeia carbônica | Alquinila | Fundir ciclopentadieno |
| `B` | Anel benzênico | Br | Ligação espessa |
| `H` | Cunha hachurada | H | Cunha hachurada · `Shift+H` Ligação hachurada paralela |
| `W` | Cunha cheia | N | Cunha cheia |
| `V` | Último modo de seleção | — | Fundir um anel de 3 |
| `D` `Y` | — | `D` → ²H | Tracejada · ondulada |
| `L` `C` `R` | — | Cl · C · R | Dupla à esquerda, centro, direita |

Em uma área vazia, pressione `9` para **Ciclohexano em cadeira (esquerda acima)** ou `0` para **Ciclohexano em cadeira (direita acima)** e clique. Com a ligação simples, clique no carbono para ligar na direção equatorial ou arraste na direção axial. No benzeno, `Shift` alterna as ligações duplas.

**Sobre um átomo** · `Q X Shift+C Shift+N` → O, X, Cl, Na. `C N O S P F I K` → C, N, O, S, P, F, I, K. `M E` → Me, Et. `Shift` + `P A E O F B S` → Ph, Ac, CO₂Me, OMe, CF₃, B, Si. As teclas seguem o padrão do ChemDraw. Personalize em [Abreviações e teclas próprias](#guide-63). Após a troca, confira carga, isótopo e número de H definido.

#### Outras ligações

![① Ligação hachurada paralela　② Ligação ondulada (configuração incerta)　③ E/Z ?](figs/pt/bonds.webp)

Para mudar uma ligação, aponte para o meio. Para desenhar uma nova, escolha o tipo e arraste na direção desejada.

<a id="guide-11"></a>

### Ligações, cadeias e anéis

**Traçar uma ligação.** Clique no espaço em branco para começar ou num átomo para seguir a direção sugerida. Ao arrastar, o traço encaixa num ângulo local próximo ou em passos de 15°. `Alt` libera o ângulo e `Shift` o comprimento. Solte sobre um átomo para ligar ou editar a ligação.

**Ordem.** Cliques com **Ligação simples** removem primeiro o estilo especial, depois alternam 1 → 2 → 3 → 1. Clique na dupla comum com **Ligação dupla** ou use o botão direito e escolha **Posição da ligação dupla → Auto / Centro / Esq. / Dir.**. Só a linha paralela muda de lugar.

**Cadeia carbônica.** Pressione `Z` no espaço vazio e arraste dali ou de um átomo. O passo é de 15°. `Shift` inverte o zigue-zague. Segure `Ctrl` no início ou no trajeto para virar. Volte para encurtar. Um clique cria 3 ligações no vazio ou 1 no átomo. `Alt` + clique repete a última quantidade de carbonos adicionados nesta aba.

C≡C–, –C≡C e =C= ficam alinhados. Arraste até o átomo desejado. Se as pontas não se alinharem, nada muda. Para evitar átomos e rótulos, inverta o zigue-zague ou mude a rota. Arraste com `Alt` para ângulo livre.

**Definir a quantidade de carbonos.** Durante o arraste normal, mantenha o botão do mouse pressionado e digite um número de `1` a `200`. Corrija com `Backspace`. Ao digitar `12` no espaço vazio, C₁₂ indica 12 carbonos e 11 ligações. A partir de um átomo, +C₁₂ acrescenta 12 carbonos. Solte para confirmar ou pressione `Esc` para cancelar. O modo de traçado com mudanças de direção não aceita números.

**Anéis.** Escolha o anel. Ao apontar, confira a prévia e a barra de status. Se houver sobreposição, gire ou mova a estrutura vizinha.

| Destino | Resultado |
| --- | --- |
| Vazio | Inserir isolado. Arraste para girar, `Alt` libera o passo de 15°. |
| Meio da ligação | Clique para compartilhar a aresta ou arraste para um dos lados para ver a fusão. Solte para posicionar. |
| C comum com duas ligações em anel saturado | O anel saturado compartilha o C para uma junção espiro. |
| Heteroátomo, rótulo de grupo ou benzeno em C com ≥2 vizinhos | Uma ligação é adicionada. Insira benzeno no vértice de outro para obter bifenila. |

**Conectar por ligação simples.** Escolha um anel ou modelo e clique com `Alt` em um átomo com valência disponível. Por exemplo, use a ferramenta de ciclopentano em um vértice do ciclo-hexano para ligar os anéis sem compartilhar o vértice. Para fundi-los, arraste a partir de uma ligação para o lado desejado. Se ficarem separados, amplie o desenho e confira a conexão.

![① Arraste do meio da ligação para fora　② Confira a prévia azul　③ Solte para formar naftaleno](figs/drag-ring.webp)

<a id="guide-12"></a>

### Rótulos e abreviações

Use `V` e clique duas vezes no átomo, aponte e pressione `Enter` ou `F2`, ou escolha **Editar rótulo…** com o botão direito. `Enter` confirma e `Esc` cancela. Confirme em branco para restaurar o carbono do esqueleto. Limite de 200 caracteres por rótulo.

Com a ferramenta de seleção, mantenha Shift pressionado e clique em dois carbonos terminais. Selecione apenas átomos. Use `N` para nitrogênio ou `Shift+O` para OMe. Se houver ligação incompatível, nada muda. `Ctrl+Z` desfaz a edição em conjunto.

| Entrada para copiar | Uso |
| --- | --- |
| `13CH3`, `D`, `T` | ¹³CH₃ terminal, deutério ou trítio. |
| `NH3+`, `O-`, `Fe3+` | Defina a contagem de H e a carga. Confira as ligações vizinhas. |
| `OMe`, `CO2Et`, `NHBoc`, `CH2OH`, `B(OH)2`, `PPh3` | Selecione grupos reconhecidos e use **Estrutura → Grupos abreviados → Expandir abreviações**. Salve grupos longos em [Abreviações e teclas próprias](#guide-63). |
| `R1`, `Ar` | Marcadores genéricos. Grupos indefinidos impedem o cálculo da massa total e da análise elementar completa. |
| `[Ar]`, `[Ac]`, `[Pr]`, `[Ts]` | Colchetes especificam um elemento. `Ac` é acetila, `[Ac]` actínio. |

A expansão vale para locais válidos selecionados ou, sem seleção, para o desenho todo. Marcadores e texto livre não geram estruturas definidas.

Para representar um grupo já desenhado como Boc, clique com o botão direito na ligação simples que o une à estrutura, escolha **Identificar grupo terminal…** e [confira a prévia](#guide-63).

> [!TIP]
> Para números de figura ou condições, clique no vazio com **Texto**. O rótulo de átomo muda a interpretação da estrutura.

<a id="guide-13"></a>

### Carga, isótopos e radicais

![① Elemento ou rótulo　② Mais propriedades do átomo　③ Mostrar símbolo C](figs/pt/atom.webp)

Selecione um átomo, edite **Elem./texto** e pressione `Enter`. Se o painel estiver oculto, ative **Exibir → Propriedades**. Expanda **Mais propriedades do átomo**.

| Propriedade | Ação |
| --- | --- |
| Carga | Defina com `−2 − 0 + +2`. Ajuste de −8 a +8 com as ferramentas de carga ou sobre o átomo com `+` / `=`, `-`. |
| Isótopo | A faixa 1–999 do número de massa só limita a entrada. Em branco, abundância natural. |
| Radical | 0, 1 ou 2 elétrons desemparelhados. Clique com a ferramenta ou use `.` sobre o átomo para 1 → 2 → 0. |
| Nº de H | Vazio para automático, `0` para nenhum H. Confira após alterar a ordem de ligação. |
| Pares isolados | Escolha 0–4 pares ou a ferramenta de pares em **Símbolos químicos**. Só visual, sem alterar a valência. |
| Mostrar símbolo C | Só para esse carbono. Botão direito para exibir ou **Ocultar símbolo C**. |

Dois pontos de radical no mesmo átomo indicam dois elétrons desemparelhados, um tripleto em MOL (`RAD=3`). Para um par livre use **Pares isolados**. Os pontos não representam um singleto (`RAD=1`). Confira à parte a multiplicidade de spin da molécula, veja [Solvatos e declarações](#guide-33).

Na seleção parcial, átomos e ligações aparecem separados. **Misto / Vários valores** indica valores diferentes. Alterações valem para toda a lista. Para a molécula toda use **Átomos e ligações → Edição em lote…** e depois **Concluir edição em lote**. Edite átomos isolados em **Átomos e ligações**. A borda laranja alerta para a valência. Confira elemento, ordem, carga, H e conexões dos grupos.

<a id="guide-14"></a>

### Estereoquímica e coordenação

![① Estereoquímica e traço　② Posição da ligação dupla　③ Excluir ligação](figs/pt/bond.webp)

| Representação | Desenho e conferência |
| --- | --- |
| Cunha cheia, Cunha hachurada | Arraste do centro estereogênico para fora, com a ponta estreita na origem. Para converter, clique no traço perto do centro. Repita com a mesma ferramenta ou use **Inverter cunha** no botão direito para inverter. |
| Ligação ondulada (configuração incerta) | Para configuração indefinida em ligação simples. Hachuras paralelas, tracejado e traço grosso têm ferramentas próprias. Esses estilos tornam a ligação simples. |
| Ligação dupla cruzada (geometria incerta) | Repita para restaurar a dupla normal. Alguns anéis pequenos e macrociclos conjugados mantêm o aspecto comum. Confira tipo e nota à direita. |
| Ligação dativa | Arraste do doador ao receptor. Clique de novo ou escolha **Inverter ligação dativa** com o botão direito. A seta de reação não liga átomos. |

Ative **Exibir → Exibição de estruturas → Mostrar rótulos R/S e E/Z**. Insira **Modelos de estruturas → Biomoléculas → L-alanina** e procure o S roxo no centro quiral. A atribuição depende do RDKit. A ausência de marca não exclui estereoisomeria.

**Configuração.** Com um H implícito, prefira uma só cunha. A verificação da estrutura localiza ambiguidades. Inverter a estrutura toda troca as cunhas cheias e tracejadas e mantém a configuração. Para o enantiômero, edite os centros e confira o resultado.

Selecione a origem da cunha ou um centro agrupado. Em **Mais propriedades do átomo → Configuração**, escolha **Absoluta / Mistura (AND) / Relativa (OR)**. Reutilize um grupo na molécula ou crie um em **Grupo estéreo / Novo grupo**. Aceita seleção múltipla, desfazer e refazer.

`&1` e `or1` ficam visíveis sem R/S. A numeração começa em 1 por molécula e tipo. R em `R &1` só descreve o desenho. O indicador quiral V2000 em 0 pode gerar AND. Confira a configuração absoluta antes de converter em lote. Preserve grupos em `.chemdoc`, V3000 ou CDXML.

> [!TIP]
> As setas de reação não entram na fórmula molecular. Confira as ligações dativas entre dois carbonos isolados. Se desenhou uma por engano, selecione-a e escolha **Converter em seta de reação**. Use `Ctrl+Z` para desfazer.

<a id="guide-15"></a>

### Usar e salvar modelos

1. Abra **Cadeias e anéis → Modelos de estruturas** à esquerda. Busque `NDI` e clique em **Diimida de naftaleno (NDI)** ou pressione `Enter` para o primeiro resultado. Aceita nomes em chinês e inglês e abreviações como `indole` e `THF`. `Esc` limpa a busca e, na segunda vez, fecha a biblioteca.
2. Clique no vazio para inserir ou arraste para girar. `V` volta à seleção.
3. Passe o ponteiro sobre um átomo ou ligação para visualizar. Um carbono terminal pode coincidir com o do modelo. Nos outros locais é possível formar uma ligação simples. Arraste de uma aresta compatível para escolher o lado da fusão. Se o local estiver ocupado, escolha outro ponto ou coloque o modelo à parte. Para manter o carbono terminal, clique nele com `Alt` e o modelo será conectado por uma ligação simples.
4. A estrela superior direita alterna os favoritos. **Recentes** guarda os últimos 12. Com foco na categoria use `←`, `→`, `Home` e `End`.

![① Buscar modelos　② Selecionar　③ Salvar como modelo](figs/pt/templates.webp)

![① Nome do modelo　② Átomo　③ Salvar modelo](figs/pt/saveTpl.webp)

#### Meus modelos

1. Clique duas vezes na ligação para a estrutura inteira ou use o laço para um fragmento. Só os átomos selecionados e suas ligações internas são salvos, sem textos e setas separados.
2. **Estrutura → Salvar como modelo…** / **Modelos de estruturas → Salvar como modelo…**
3. Nomeie e **clique no átomo de conexão** na prévia. Confira o círculo azul, clique em **Salvar modelo** e reutilize em **Meus modelos**. Exclua pela miniatura. Em caso de engano, clique logo em **Desfazer** no aviso.

Limites locais de 200 modelos, 80 caracteres por nome, 2.000 átomos e 4.000 ligações por modelo. Grupos estereoquímicos relativos ou mistos, certas geometrias de Pt, solvatos declarados e avisos de importação podem impedir a gravação. Confira **Estrutura → Revisar importação…** e guarde uma cópia nativa.

<a id="guide-16"></a>

### 100 modelos incluídos

Procure por categoria na biblioteca. **Bifenila** fica em **Outros** porque os dois anéis benzênicos se unem por uma ligação simples sem compartilhar aresta.

| Categoria do modelo | Modelo |
| --- | --- |
| Heterociclos aromáticos (14) | Piridina, Pirimidina, Pirazina, Piridazina, 1,3,5-triazina, Furano, Tiofeno, Pirrol, Imidazol, Pirazol, Oxazol, Tiazol, 1,2,3-triazol, Tetrazol |
| Heterociclos saturados (10) | Piperidina, Pirrolidina, Morfolina, Piperazina, Tetraidrofurano, Tetraidropirano, 1,4-dioxano, Oxirano, Azetidina, Tetraidrotiofeno |
| Anéis fundidos (26) | Naftaleno, Antraceno, Fenantreno, Pireno, Fluoreno, Indeno, Tetralina, Indol, Benzofurano, Benzotiofeno, Benzimidazol, Benzotiazol, Quinolina, Isoquinolina, Quinoxalina, Purina, Carbazol, Acridina, Fenotiazina, Fenoxazina, Dibenzofurano, Dibenzotiofeno, Fenazina, 1,10-Fenantrolina, Perileno, Trifenileno |
| Fluoróforos e corantes (17) | Cumarina, 1,8-naftalimida, Diimida de naftaleno (NDI), Diimida de perileno (PDI), BODIPY, Fluoresceína (lactona), Fluoresceína (diânion), Rodamina B (lactona), Rodamina B (cátion), Rodamina B (zwitteríon), Cianidina (cátion), Antraquinona, Dicetopirrolopirrol (DPP), Trifenilamina, Tetrafeniletileno, Porfirina, Benzotiadiazol (BTD) |
| Biomoléculas (25) | Glicina, L-alanina, L-fenilalanina, L-cisteína, L-tirosina, L-triptofano, L-lisina, L-prolina, L-arginina, L-asparagina, Ácido L-aspártico, L-glutamina, Ácido L-glutâmico, L-histidina, L-isoleucina, L-leucina, L-metionina, L-serina, L-treonina, L-valina, Adenina, Guanina, Citosina, Timina, Uracila |
| Outros (8) | Adamantano, 18-coroa-6, Ciclopentadieno, Norbornano, Decalina, Ciclo-hexeno, 1,4-ciclo-hexadieno, Bifenila |

<a id="guide-60"></a>

### Colchetes, orbitais e formas

![① Unidade repetitiva　② Estado de transição　③ Ligação de hidrogênio　④ Ligação multicentro　⑤ Orbitais　⑥ Anel preenchido e círculo](figs/objects.webp)

Abra `objects.chemdoc` para experimentar. Esses objetos mudam apenas o desenho, não a fórmula, o nome nem um arquivo MOL. As ferramentas ficam à esquerda, no grupo Gráficos. As ligações de hidrogênio e outras linhas ficam no grupo Notas. O pequeno triângulo de um botão [abre](#guide-09) as outras ferramentas do grupo.

| Ferramentas | Uso |
| --- | --- |
| Colchetes, parênteses, chaves | Selecione a estrutura e use Objeto → Adicionar colchetes para [ ]ₙ ou [ ]‡. Ou clique na estrutura ou trace um quadro. Clique duas vezes para editar o índice. À direita defina o expoente, o estilo ou apenas um lado. |
| Ligações de hidrogênio, conexão tracejada | Arraste de um átomo a outro |
| Ligação multicentro, ligação dativa multicentro | Arraste do metal até o centro de um anel ou o meio de uma ligação. A ligação dativa tem uma seta |
| Retângulo, retângulo arredondado, elipse, círculo | Arraste. Shift cria um quadrado ou círculo e Alt desenha a partir do centro |
| Linha reta, linha tracejada, linha espessa, linha ondulada, arco | Arraste do início ao fim. Arraste o meio de um arco para curvá-lo |
| Curva livre, curva com seta, curva fechada | Desenhe com o botão do mouse pressionado. Extremidades próximas são unidas |
| Orbital p, orbital s, orbital híbrido, um só lóbulo, orbital d, orbital d (z²) | Clique em um átomo ou arraste para definir a direção. O sombreado e a fase são alterados à direita |
| Pares isolados, elétron desemparelhado | Clique em um átomo para prender a marca. Clique de novo para adicionar pares isolados. |
| Mais em círculo, menos em círculo, cátion radical, ânion radical, δ⁺, δ⁻, estado de transição ‡, obelisco † | Clique para posicionar. Os sinais em círculo são apenas gráficos. Carga positiva e Carga negativa alteram a carga |
| Preencher anel, anel deslocalizado (círculo) | Clique dentro do anel. Clique de novo para remover |

Arraste os quadrados em volta de uma forma selecionada para mudar o tamanho e a alça redonda para girá-la. Cor, preenchimento, tipo de linha e espessura são definidos à direita.

> [!NOTE]
> **Elétron desemparelhado** em um átomo marca um radical e afeta a contagem de hidrogênios e a exportação MOL. Em espaço vazio é um elemento gráfico.

<a id="guide-63"></a>

### Abreviações e teclas próprias

![① Abreviação e lado　② Antes e depois　③ Contrair em abreviação](figs/pt/nick.webp)

`Ctrl+I` → `CC(C)(C)OC(=O)N[C@@H](CO)C(=O)OC`

**Identificar um grupo predefinido.** Em uma amina protegida com Boc, clique com o botão direito na ligação simples entre o nitrogênio e o carbono da carbonila do grupo protetor. Escolha **Identificar grupo terminal…**. Confira em ① a abreviação Boc, o lado e os 7 átomos. Se houver opções nos dois lados, escolha o lado desejado. Compare o ponto de conexão e as cunhas em ② e clique em ③. `Esc` cancela.

São reconhecidos grupos terminais de 2 a 200 átomos com um único ponto de conexão. O desenho fica intacto quando não é possível confirmar a identidade ou há risco de perder o mapeamento de átomos ou os dados de quantidade. Expandir pode mudar a disposição do grupo. Para recuperar as posições originais, pressione `Ctrl+Z` logo após a alteração.

#### Minhas abreviações

1. Selecione um substituinte ligado ao restante da molécula por uma única ligação simples. Escolha **Estrutura → Grupos abreviados → Contrair em abreviação…** e confira a composição.
2. Digite um nome como `OTEG`. Salve em **Minhas abreviações** para usar em outros desenhos. Para substituir a seleção atual, marque a opção de contraí-la e clique em **OK**.
3. Fórmula, massa e SMILES usam o grupo completo. **Estrutura → Grupos abreviados → Expandir abreviações** restaura a estrutura. O desenho inclui as definições para abrir em outros computadores.

Em **Estrutura → Grupos abreviados → Minhas abreviações…** veja ou exclua as abreviações salvas. Para um grupo isolado, desenhe um `R` no ponto de ligação e selecione todo o grupo antes de contraí-lo.

Ajuda → Personalizar atalhos de átomos lista as letras que agem sobre um átomo. Clique em “Adicionar tecla”, pressione `T`, digite `OTBS` e salve. A partir daí, `T` coloca esse rótulo no átomo sob o ponteiro. “Restaurar padrões” desfaz todas as alterações. Sem Shift, `A` adiciona fenil e `Z` adiciona etinil. `Shift+A` insere Ac por padrão. É possível atribuir `Shift+Z`.

<a id="guide-79"></a>

### Unidades de repetição

![① Rótulo da unidade　② Visualização　③ Comprimento da cadeia　④ Inserir cópia](figs/pt/guide-repeat.webp)

1. Abra `repeat-unit.chemdoc` e escolha **Estrutura → Projeto de séries e polímeros → Unidades de repetição**. Para definir uma unidade, selecione os átomos internos de modo que uma ligação simples atravesse cada extremidade.
2. Defina o rótulo e a conexão em ①. Escolha **Cópia expandida** em ②, digite 3 em ③ e confira C₈H₁₈O₃.
3. Clique em ④ para inserir uma cadeia editável separada. A expansão aceita uma única unidade linear cabeça-cauda, repetida de 1 a 128 vezes. Volte à prévia da unidade para salvar apenas os colchetes e o rótulo.

<a id="guide-91"></a>

### Edição precisa

![① Definir orientação　② Prévia da estrutura　③ Aplicar](figs/pt/guide-turn.webp)

`Ctrl+I` → `C[C@@H](O)C(=O)O`

1. Pressione `V` e selecione uma ligação, como a que une o estereocentro ao carbono da carboxila no ácido láctico. Também é possível usar `Shift` para selecionar dois átomos da mesma molécula. Pressione `Ctrl+R`, escolha **Definir orientação** em ① e digite 45°. O ângulo é medido no sentido horário a partir da horizontal para a direita. A estrutura inteira faz o menor giro até ficar paralela à direção escolhida. Confira ② e clique em ③.

**Tornar ligações paralelas.** Clique primeiro na ligação de referência e depois, com `Shift`, em uma ligação de cada uma das outras moléculas. Pressione `Ctrl+R` e escolha **Paralela à primeira ligação**. Para um giro relativo, selecione a estrutura inteira e digite o ângulo em **Girar no sentido horário**.

Para girar ou inverter a estrutura em torno de um átomo, selecione-o e escolha **Objeto → Edição precisa → Transformar em torno do átomo…**.

2. Com Shift selecione duas ligações simples de substituintes e use **Trocar substituintes…**. A troca entre sítios altera a conectividade. Selecione o carbono terminal de um grupo alquila linear e defina o número de carbonos em **Ajustar cadeia de carbono…**.

3. Em **Bloquear e isolar** use **Bloquear seleção**, **Desbloquear seleção** ou **Desbloquear tudo**. Após **Ocultar seleção** ou **Isolar seleção**, volte com **Mostrar todos os objetos**.  [Unir duas estruturas](#guide-119)

<a id="guide-119"></a>

### Unir duas estruturas

![① Método　② Prévia　③ Estrutura fixa　④ Aplicar](figs/pt/guide-join.webp)

1. Pressione `6` e clique em duas áreas livres para desenhar dois anéis de seis membros. Com `V`, clique em um carbono do primeiro anel e, com `Shift`, em outro do segundo. À direita, escolha **Unir estruturas…**.

2. Em ①, **Ligação simples** une os anéis. **Fundir átomos** forma o composto espiro de ② com um carbono em comum. O azul indica a junção somente na prévia. Confira a fórmula.

3. A primeira estrutura fica fixa. Use ③ para trocar o lado fixo e ④ para aplicar. `Ctrl+Z` restaura as duas estruturas.

**Fusão por ligação.** Selecione uma ligação simples em cada anel. Para obter naftaleno com dois anéis de benzeno, selecione uma ligação dupla de cada um. Isso preserva a valência do carbono.

A união altera a conectividade. Marcas estereoquímicas, bloqueios ou registros vinculados podem impedir a união. Para mudar a posição, consulte [Seleção e rotação](#guide-120).

<a id="guide-92"></a>

### Quiralidade axial, helicoidal e planar

![① Configuração　② Nome　③ Aplicar](figs/pt/guide-axis.webp)

1. Importe o [6]heliceno abaixo com Ctrl+I. Abra **Estrutura → Quiralidade axial, helicoidal e planar**, escolha P ou M em ①, confira ② e clique em ③.

```
c1ccc2c(c1)ccc1ccc3ccc4ccc5ccccc5c4c3c12
```

2. Atribua apenas configurações conhecidas. Também aceita certos alenos, biarilos impedidos e [2.2]paraciclofanos monossubstituídos. Limpe com **Não definido**. Salve em `.chemdoc` ou no registro SDF completo.

<a id="guide-94"></a>

### Design de polímeros

![① Arquitetura　② Monômero　③ Adicionar bloco　④ Copiar　⑤ Inserir estrutura](figs/pt/guide-chains.webp)

1. Abra **Estrutura → Projeto de séries e polímeros → Design de polímeros**. Em ① escolha **Copolímero em bloco** com Cl e OH nas extremidades. Em ② escolha PS seguido de PMMA com n e m.

2. Adicione blocos em ③. Confira colchetes, extremidades e ordem. Copie os nomes em ④ e insira as unidades em ⑤. Para uma cadeia finita, escolha **Cópia expandida** e comprimentos inteiros.

## Texto, layout e estilos

<a id="guide-18"></a>

### Texto e índices

![2a (85%)](figs/pt/text.webp)

![① Tamanho (pt)　② Entrelinha (×)　③ Rotação (°)　④ Formato químico](figs/pt/details.webp)

**Editar → Localizar e substituir texto…** · `EtOH` → `MeOH`

Pressione `Ctrl+H` para alterar legendas ou condições de reação. Selecione uma seta para incluir as condições vinculadas a ela. Cada linha mostra a primeira alteração da caixa de texto e o total de substituições. Desmarque as caixas que deseja manter. Deixe a substituição em branco para excluir as ocorrências. `Ctrl+Z` desfaz o lote inteiro. Os rótulos atômicos, os nomes gerados e os registros moleculares são preservados.

**Texto**. Use `T` e clique no vazio. Clicar no átomo edita seu rótulo. `Enter` insere linha, `Ctrl+Enter` conclui e `Esc` cancela. Reabra com clique duplo, `Enter` ou `F2` sobre o texto. Confirmar vazio exclui o texto. Editar nome gerado o desvincula da estrutura.

**Caracteres selecionados.** Use **B** (`Ctrl+B`), **I** (`Ctrl+I`), **x²**, **x₂** para negrito, itálico, sobrescrito e subscrito. Mude fonte e cor ou insira por **Símbolos** (α, β, λ, Φ, Å, ±, ×, →, ⇌, ≤, ≥). A entrada preserva o original. Há prévia se couber. Confira os índices ao confirmar.

Ative **Formato químico** à direita. Alguns índices são automáticos. Use `^` e `_`, com chaves para vários caracteres.

| Texto para copiar | Resultado |
| --- | --- |
| `H2O`, `C6H5OH` | H₂O, C₆H₅OH |
| `SO4^{2-}`, `Fe^{3+}` | SO₄²⁻, Fe³⁺ |
| `λ_{em} = 520 nm` | Só em fica subscrito. |
| `10^{-3} mol L^{-1}` | 10⁻³ mol L⁻¹ |
| Elem./texto · `R^a`, `BAr^F_4` | Automático · `R1`, `CO2Me`, `C1-6alkyl` |

Para manter o sublinhado, desative a formatação ou digite `\_`. Para texto simples, selecione só o texto e use **Copiar texto** no botão direito.

**Caixas inteiras.** Selecione uma ou mais com `V`. Ajuste tamanho (2–400 pt), fonte, cor, espaçamento (0,5–5×), largura (1–10.000 pt), rotação (−360° a 360°), negrito, itálico e alinhamento à esquerda, centro ou direita. Limpe tamanho e fonte para seguir o estilo, use **Padrão** na cor e limpe a largura para ajustar ao texto. Uma caixa tem alça direita de largura.

<a id="guide-19"></a>

### Selecionar e mover

| Objetivo | Ação |
| --- | --- |
| Estrutura conectada | `V` e clique duplo na ligação, ou botão direito no átomo ou ligação e **Selecionar estrutura inteira**. No átomo de um registro, **Selecionar registro inteiro** inclui o registro todo. |
| Ajustar a seleção | Arraste uma caixa no espaço em branco ou escolha o laço pelo triângulo. `Shift`+clique inclui ou remove um objeto. Segure `Shift` para incluir outra área. `Esc` cancela o laço. |
| Texto, setas, ligações | Enquadre a caixa de texto inteira ou envolva seu centro com o laço. Inclua as duas pontas da seta. Os dois átomos incluem a ligação. |
| Mover estrutura | Sem seleção, arraste uma ligação. Com caixa, arraste o conteúdo, o interior vazio ou a borda. |
| Mover um átomo | Limpe a seleção e arraste o átomo. Ele pode se fundir com outro não adjacente. Observe a indicação de destino. Propriedades conflitantes impedem a fusão. |
| Mover e copiar | Setas para mover, `Shift` ×10. Arraste com `Ctrl` para copiar. `Ctrl+D` repete o deslocamento. `Ctrl+Z` desfaz, `Ctrl+Y` ou `Ctrl+Shift+Z` refaz. |

**Navegar sem deslocar o desenho.** Desfaça a seleção, aponte para um átomo ou ligação e use as setas para alternar entre ambos. Com `Shift`, avance entre itens do mesmo tipo. Com `Shift+Alt`, vá para um átomo de uma estrutura próxima. Confira o destaque antes de digitar um elemento ou uma ordem de ligação. Mova o mouse ou pressione `Esc` para sair.

**Excluir.** `Delete` ou `Backspace` exclui a seleção. Sem seleção, exclui o item sob o ponteiro. Um clique na ligação seleciona também os dois átomos. Para romper só a ligação, clique com o botão direito e escolha **Excluir ligação**. Carbonos isolados sem rótulo podem desaparecer. Com `E`, clique ou arraste para apagar.

`Esc` cancela o arraste, limpa a seleção e volta ao seletor. Trocar de ferramenta também limpa a seleção. `Ctrl+A` seleciona tudo. O botão direito no vazio mostra **Colar** ou **Selecionar tudo** e, com seleção, **Aplicar estilo de revista · Organizar estrutura · Girar e inverter · Alinhar e distribuir · Salvar como modelo…**. Na ligação, o menu próprio tem prioridade.

![① Arraste a seleção com Ctrl　② Ctrl+D repete o espaçamento](figs/drag-copy.webp)

<a id="guide-120"></a>

### Seleção e rotação em torno de um ponto

![① Centro da seleção　② Carbono da carbonila fixo　③ 60° no sentido horário](figs/drag-turn.webp)

1. Abra `aspirin.chemdoc`, pressione `V` e clique duas vezes em uma ligação. Com `Alt`, arraste o centro em ① até o carbono da carbonila inferior. Mantenha `Shift` para suspender o encaixe.

2. Também é possível clicar na alça de rotação e depois no pivô. Verifique ②. Arraste a alça até 60° como em ③. `Alt` permite girar livremente e `Esc` cancela. Mudar a seleção redefine o centro.

Outra opção é escolher **Estrutura → Transformação e perspectiva → Definir centro de rotação** e clicar na tela. O comando passa a ser **Redefinir centro de rotação**.

3. Escolha uma ligação e pressione `Ctrl+R` para fixar uma extremidade. Após girar uma molécula inteira, selecione outra e pressione `F4` ou escolha **Repetir rotação** no mesmo menu. Atalhos personalizados têm prioridade.

**Seleção múltipla.** `Shift` e clique duplo adicionam ou removem uma molécula. Use `Tab` e `Shift+Tab` na tela. Arrastar entre molduras não move as estruturas.

**Contorno.** A caixa e o laço realçam os objetos em tempo real. Segure Espaço para mover o contorno. `Esc` preserva a seleção anterior. Desfaça de uma vez o deslocamento contínuo com a tecla de seta.

<a id="guide-20"></a>

### Alinhar e reorganizar

#### Alinhar e distribuir

1. Disponha duas estruturas e uma seta da esquerda para a direita, deixando espaço entre os extremos. Enquadre os três ou adicione com `Shift`. Insira as condições depois.
2. Use **Estrutura → Alinhar e distribuir → Centralizar na vertical** para alinhar os centros na horizontal e depois **Distribuir na horizontal**. Os extremos ficam fixos e os espaços entre bordas se igualam. Em caso de sobreposição, afaste os extremos.
3. Para uma coluna use **Centralizar na horizontal → Distribuir na vertical**. Alinhe à esquerda, direita, acima ou abaixo também em **Organizar**. São necessários 2 objetos para alinhar e 3 para distribuir. Uma estrutura conectada parcialmente selecionada conta por inteiro.

#### Girar e inverter · Organizar estrutura

| Controle | Escopo e efeito |
| --- | --- |
| Alça redonda acima | Passos de 15° ou livre com `Alt`. Para uma caixa de texto, digite o ângulo à direita. |
| Rotação precisa · `Ctrl+R` | Usar uma ligação ou dois átomos como referência. Veja [Edição precisa](#guide-91). |
| Quadrado inferior direito | Escala proporcional, veja [Cor, grupos e escala](#guide-61). |
| Estrutura → Transformação e perspectiva → Girar 90° à direita / Girar 90° à esquerda | Seleção ou, sem seleção, todo o desenho, em torno do centro |
| Estrutura → Transformação e perspectiva → Inverter na horizontal / Inverter na vertical | `Ctrl+Shift+H` / `Ctrl+Shift+V` · Seleção ou, sem seleção, todo o desenho |
| Estrutura → Organizar estrutura | `Ctrl+Shift+K` usa RDKit. Um átomo basta para a estrutura inteira e outros componentes do registro podem mudar de lugar. Sem seleção, todas. Avisa se faltar espaço ou não puder preservar a estrutura. |
| Estrutura → Layout e estilo → Uniformizar comprimentos de ligação | Ajusta a mediana dos comprimentos ao alvo do documento mantendo proporções internas. Pode redefinir estilos e tamanhos locais. Para distorção local, tente primeiro a limpeza. |

![Adamantano e fluorenona antes e depois do ajuste](figs/cleanup.webp)

Nomes vinculados acompanham a estrutura. Setas e notas ficam fixas. Afaste os vizinhos se faltar espaço. `Ctrl+Z` desfaz.

<a id="guide-21"></a>

### Visualização e propriedades

![Exibir](figs/pt/view.webp)

![① Nome do registro　② Girar e inverter　③ Átomos e ligações](figs/pt/name.webp)

- `Ctrl+roda` amplia no ponteiro. Em **Exibir**, use `Ctrl+=` ou `Ctrl+-`. Clique na porcentagem da barra de status para escolher um valor ou digitar de 5% a 1600%.
- `Ctrl+0` ajusta o desenho, `Ctrl+1` volta a 100% e `Ctrl+2` ajusta a seleção. Em **Zoom por área** (`Ctrl+3`), arraste um retângulo ou clique para dobrar o zoom. `Esc` cancela. `Ctrl+4` restaura a vista anterior.
- `Roda / Shift+roda` rola na vertical ou horizontal. Arraste com Espaço ou o botão do meio para mover a vista.
- **Exibir** · Colorir átomos, Mostrar CH₃ terminais, Mostrar rótulos R/S e E/Z, Mostrar numeração dos átomos, Grade, Propriedades. Arraste a borda junto à tela para ajustar a largura. Clique duas vezes para restaurá-la.
- Os números seguem a ordem atual, independentemente dos localizadores de nomenclatura. Grade, números e marcas estereoquímicas roxas ficam fora da imagem normal. Use texto para notas permanentes. Alinhamento e reações em [Alinhar e organizar uma reação](#guide-59).

**Resultados ao lado do desenho.** No alto à direita da análise, use **Encaixar à direita / Encaixar na parte inferior**. Arraste a divisória e clique duas vezes para restaurar. Arraste para mover, use a roda do mouse para alterar o zoom e clique duas vezes para ver o desenho inteiro. Clique de novo no botão ativo para soltar a janela.

Com a janela fixa, localizar realça a estrutura por instantes. Os valores ficam intactos e o desenho pausa. Fechar restaura vista e seleção. A posição é lembrada na próxima análise.

<a id="guide-22"></a>

### Estilos de periódicos

![① Estilos de revista　② Comparar estilos　③ Estruturas selecionadas　④ Aplicar ao documento　⑤ Editar configurações](figs/pt/style.webp)

Abra **Arquivo → Estilo do documento → Estilos de revista…** para comparar a mesma estrutura. De ACS 1996 para Nature, a espessura passa de 0,6 a 0,595 pt e os rótulos atômicos de 10 a 6 pt. Expanda **Detalhes do estilo** para as fontes. A tabela mostra predefinições do programa. Confira as normas da revista antes de enviar.

| Estilo | Comprimento da ligação (pt) | Espessura de linha (pt) | Rótulos dos átomos (pt) | Legendas (pt) |
| --- | --- | --- | --- | --- |
| ACS 1996 | 14.4 | 0.6 | 10 | 10 |
| RSC | 12.2 | 0.5 | 7 | 7 |
| Padrão Wiley | 12.6 | 0.6 | 9 | 9 |
| Wiley-VCH (Angewandte) | 17 | 0.75 | 12 | 12 |
| Nature | 10.8 | 0.595 | 6 | 6.5 |
| Science | 12 | 0,55 | 7 | 7 |
| Elsevier | 13 | 0,6 | 8 | 8 |
| Thieme (Synthesis/Synlett) | 10.12 | 0.567 | 6 | 6 |
| Apresentação / pôster | 28.8 | 1.2 | 20 | 20 |

<a id="guide-23"></a>

### Estilo personalizado

![① Comprimento da ligação　② Salvar como　③ Salvar estilo](figs/pt/editor.webp)

**Desenho inteiro.** **Aplicar ao documento** redimensiona estruturas e setas com o comprimento da ligação e uniformiza estilos e tamanhos manuais. O zoom também se ajusta e a diferença visual pode ser pequena. Um estilo salvo aplicado ao documento passa aos desenhos novos. O inicial é ACS 1996.

**Seleção.** Selecione objetos, escolha uma opção à direita em **Estilo da seleção → Alterar estilo…** e clique em **Aplicar à seleção**. Um átomo afeta a estrutura inteira. Inclui textos e setas selecionados. A barra superior indica o estilo do documento. Veja os ajustes locais em **Estilo da seleção → Configurações e fontes**. O clique duplo aplica na hora. Na primeira vez, use o botão de escopo.

**Ajustes próprios.** Use **Arquivo → Estilo do documento → Editar configurações de estilo…** para o documento ou **Estilo da seleção → Editar configurações…** para a seleção. Comprimento de ligação, espessura, largura de traços grossos ou cunhas, margem e espaçamento de hachuras usam pt ou cm. A separação da dupla é uma porcentagem do comprimento. Ambos os tamanhos usam pt. Fontes disponíveis — Arial, Helvetica, Times New Roman. Informe valores positivos e **Salvar como**, clique em **Salvar estilo**. Escolha na lista e aplique para usar. Acesse **Editar configurações…** para atualizar ou **Excluir estilo** para excluir.

<a id="guide-55"></a>

### Inclinar uma estrutura na página

Abra `perspective-before.chemdoc`. Pressione V e clique duas vezes em uma ligação para selecionar a molécula inteira. Arraste o trapézio ① no canto superior direito. Observe o anel e o ângulo ② e solte o botão. A alça redonda gira a estrutura no plano.

![① Alça de perspectiva　② Ângulo　③ Perspectiva da estrutura](figs/pt/perspective.webp)

Você também pode usar Estrutura → Transformação e perspectiva → Perspectiva da estrutura ou Ctrl+Shift+D e arrastar dentro da seleção. Shift fixa um eixo, Alt permite o ajuste fino e Esc cancela. As setas ajustam em etapas. Use ③ para inclinar de novo, desative a espessura conforme a profundidade ou escolha Restaurar vista frontal.

Compare com `perspective-after.chemdoc`. A conectividade e a orientação das cunhas são preservadas. Salve em .chemdoc para ajustar depois. Ctrl+E exporta a vista em SVG. MOL e SDF usam as coordenadas frontais.

Quando duas ligações na mesma estrutura se cruzam sem compartilhar um átomo, pode aparecer um intervalo no traço de trás se o ângulo e o espaço permitirem. O intervalo fica transparente no SVG. O cruzamento não adiciona um átomo e as cunhas permanecem intactas.

<a id="guide-56"></a>

### Organizar estruturas em grade

Abra `series.chemdoc`, pressione Ctrl+A e escolha Estrutura → Layout e estilo → Organizar estruturas em grade. Defina as colunas e o espaçamento e confira as dimensões. Se o estilo da revista definir larguras de coluna, teste os ajustes de uma ou duas colunas.

![① Colunas　② Espaçamento　③ Aplicar layout](figs/pt/grid.webp)

Clique em ③. Os comprimentos das ligações são preservados. Os componentes de um registro e os nomes gerados se movem juntos. Ctrl+Z desfaz o layout de uma vez.

Selecione pelo menos duas entradas completas. Quando houver setas, marque apenas as estruturas. Setas e textos livres permanecem no lugar. Se houver sobreposição, ajuste o espaçamento ou mova as anotações.

<a id="guide-61"></a>

### Cor, grupos e escala

![① Agrupar　② Ordem　③ Cor　④ Colchetes　⑤ Redimensionar](figs/pt/objmenu.webp)

Selecione pelo menos dois objetos. Mantenha `Ctrl+Shift+Alt` pressionadas e use L, C ou R para alinhar à esquerda, ao centro ou à direita, ou T, M ou B para alinhar pelo topo, meio ou base. Com três objetos ou mais, use as mesmas teclas com H ou V para igualar os espaços na horizontal ou na vertical.

Selecione átomos, ligações, textos ou setas e escolha uma cor ou um realce à direita ou no menu Objeto. Uma cor escolhida manualmente prevalece sobre Exibir → Exibição de estruturas → Colorir átomos. O círculo riscado restaura o padrão.

Ctrl+G agrupa os objetos selecionados. Um clique passa a selecionar o grupo inteiro e Alt+clique um único objeto. Ctrl+Shift+G desagrupa. Os grupos afetam apenas a seleção e o movimento, não os [registros](#guide-32). Trazer para frente e Enviar para trás mudam a ordem de textos, setas e gráficos.

Se duas ligações se cruzarem na mesma estrutura, clique em um trecho visível de uma ligação comum. No menu Objeto, escolha Trazer para frente ou Enviar para trás. Restaurar ordem recupera a exibição inicial. Ligações em cunha e cruzamentos sem espaço para uma lacuna ficam de fora.

Arraste o quadrado inferior direito da seleção para redimensioná-la com seus textos e linhas. Com Shift, o tamanho do texto e a espessura das linhas não mudam. Objeto → Redimensionar aceita uma porcentagem. Para publicação, prefira um [estilo de revista](#guide-22).

<a id="guide-78"></a>

### Gerenciar guias

![① Adicionar guia　② Posição　③ Aplicar](figs/pt/guide-guides.webp)

1. Ative **Exibir → Réguas**. Com a ferramenta de seleção, arraste uma guia da régua superior ou esquerda. Abra **Exibir → Guias → Gerenciar guias**.
2. Clique em ① e ajuste a orientação e a posição em ②. Experimente uma vertical a 3 cm e uma horizontal a 6,45 cm. Clique em ③. Ao mover a estrutura, a borda ou o centro se encaixa na guia. Segure Alt para suspender o encaixe.
3. Selecione um ou mais objetos. Use **Adicionar às bordas da seleção** para as quatro bordas ou **Adicionar ao centro da seleção** para o centro.
4. No submenu **Guias**, ative ou desative **Mostrar guias** e **Bloquear guias**. Clique duas vezes em uma guia desbloqueada ou arraste-a de volta à régua para removê-la. Use **Limpar guias** para remover todas. As guias são específicas de cada aba e ficam fora dos arquivos salvos ou exportados.

<a id="guide-90"></a>

### Layouts alternativos

![① Layouts alternativos　② Orientação da ramificação　③ Aplicar layout](figs/pt/guide-layout.webp)

1. Selecione uma molécula inteira e abra **Estrutura → Layout e estilo → Layouts alternativos**. Compare as cadeias em ① e ② e clique em ③. Para mover só um trecho, selecione-o e use **Ajustar somente a seleção**.

2. Selecione o núcleo NDI e use **Ajustar estrutura com a seleção fixa** para preservá-lo. Para várias edições, escolha **Objeto → Bloquear e isolar** e **Fixar posições atômicas**, **Fixar ângulos de ligação** ou **Fixar sistema de anéis**. Ao fixar o vértice, fixe também os vizinhos. Use **Remover todas as fixações** para liberar.

<a id="guide-93"></a>

### Uniformizar estilo da figura

![① Colunas　② Largura da coluna　③ Rótulos dos painéis　④ Aplicar layout](figs/pt/guide-plate.webp)

1. Abra `series.chemdoc` e escolha Science ou Elsevier em **Arquivo → Estilo do documento → Estilos de revista…**. Use **Estrutura → Layout e estilo → Uniformizar estilo da figura** para manter a disposição.

2. Para uma nova grade, escolha **Organizar estruturas em grade**, defina 3 colunas em ① ou ajuste a largura em ②. Selecione a, b, c em ③, confira e clique em ④. Use Ctrl+E para verificar largura final, tamanho da fonte e espessura do traço.

## Nomenclatura química

<a id="guide-24"></a>

### Comparar os dois nomes

Abra `rule-20.chemdoc`. Limpe a seleção com `Esc` e pressione `Ctrl+K`. Comece pelo complexo de platina da primeira linha. Para o desenho, veja [Materiais e complexos](#guide-26).

![① Estruturas a nomear　② Nomenclatura　③ Nome, fórmula ou motivo　④ Mostrar na tela　⑤ Inserir　⑥ Inserir nome em chinês / Inserir nome em inglês　⑦ Copiar tabela](figs/pt/workbench.webp)

1. Em ① alterne entre seleção e tela inteira. Escolha **Sistemática** em ②. Digite `01` ou parte do nome em ③. Clique em uma linha para conferir prévia, nomes chinês e inglês, fórmula e avisos.
2. Use ⑤ para copiar ou inserir o nome no idioma desejado. Para editar, ④ **Localizar na tela** fecha a área de trabalho e seleciona a estrutura.
3. Limpe a busca para inserir em lote com ⑥. Para uma lista sem texto no desenho, use ⑦. Veja [Filtrar e inserir](#guide-25).

<a id="guide-25"></a>

### Filtrar e inserir

#### Conferir o filtro

- **Incompletos** lista estruturas sem nome chinês ou inglês. Use **Com notas** para avisos. Busque por nome, fórmula, número ou mensagem.
- Avisos e cabeçalhos TSV seguem o idioma da interface. Expanda **Ver mensagem original** para detalhes. Os nomes permanecem em chinês e inglês.
- Até 30 linhas por página. `↑` e `↓` mudam de linha, `Home` e `End` vão aos extremos do filtro. **Parar** interrompe o cálculo e **Gerar nomes novamente** repete.

#### Inserir · Copiar tabela · Exportar TSV…

1. À direita, **Inserir** atua em uma linha. Os botões com contagem inserem ou atualizam nomes disponíveis no idioma escolhido entre as linhas filtradas, até 300 por vez. `Ctrl+Z` desfaz o lote.
2. **Copiar tabela** permite colar em planilha. **Exportar TSV…** grava texto tabulado. Ambos incluem **todas as linhas processadas** do filtro em todas as páginas. A interrupção exclui as não calculadas.
3. Confira sistema, regras e motivos. Massa e carga líquida ficam separadas. Veja [Fórmula e identificadores](#guide-29) e [Massa e análise elementar](#guide-30).

#### Após editar a estrutura

Clique no nome automático para ver sistema, idioma e regras. Use **Gerar novamente** no aviso ou repita o comando na estrutura. Editar o texto quebra o vínculo.

**Estrutura → Mais opções de nomenclatura → Últimos nomes gerados…** mostra motivos e localiza resultados diretos. Confira conexões, H definidos, cargas, configuração, **Revisar importação…** e registro. Fora da cobertura, guarde o desenho e confira o nome à parte.

<a id="guide-26"></a>

### Materiais e complexos

Abra `rule-20.chemdoc`. Cargas e ligações de coordenação identificam os ligantes. Os dois N e os dois Cl⁻ apontam para Pt²⁺. Carga líquida 0. O desenho usual com ligações simples Pt–Cl não atende à regra.

![N → Pt²⁺ ← Cl⁻](figs/ptRight.webp)

![Pt–Cl ×](figs/ptWrong.webp)

| Estrutura | Nome em chinês | Nome em inglês |
| --- | --- | --- |
| Complexo de Pt | 二氯·(4,4′-二叔丁基-2,2′-联吡啶-κ²N,N′)合铂(II) | dichlorido(4,4′-di-tert-butyl-2,2′-bipyridine-κ²N,N′)platinum(II) |
| Ciclo fundido com Se | 4,4-二甲基-4H-二硒吩并[3,2-b:2′,3′-d]硅杂环戊二烯 | 4,4-dimethyl-4H-diselenopheno[3,2-b:2′,3′-d]silole |
| Bisfosfonato | P,P′-(苯-1,4-叉基)二膦酸四甲酯 | tetramethyl P,P′-(1,4-phenylene)bis(phosphonate) |
| Ditiocarbamato | N,N-二乙基二硫代氨基甲酸乙酯 | ethyl N,N-diethylcarbamodithioate |

#### Cobertura e revisão

Também abrange compostos orgânicos acíclicos e cíclicos comuns. Alguns nomes são retidos. O inglês nem sempre é o nome preferido da IUPAC.

| Área | Exemplos | Conferir |
| --- | --- | --- |
| Optoeletrônica | Núcleos fundidos e espiro, ciclos Se/Te, grupos aldeído, carboxila, ciano e sulfônico | Sentido da fusão, cabeças de ponte, H indicados, oxidação e substituição. |
| Reagentes orgânicos | Ácidos diborônicos e bisfosfônicos, alguns ésteres, ditiocarbamatos, xantatos, tiurams e alguns organometálicos | Mantenha C–metal. Confira a ordem S/O. Não se inferem agregados ou espécies em solução. |
| Inorgânicos e complexos | Óxidos, oxiácidos, sais, alguns halocomplexos, bipiridinas substituídas, fenantrolina, fosfinas e éteres de coroa | Doador → metal. Confira carga e coordenação. Inclua contraíons no mesmo registro. |

> [!TIP]
> Abra `rule-22.chemdoc` para ver quatro exemplos da regra 22 em vigor. Veja o íon complexo de Ru e o composto espiro da regra 21 em [Exemplos complexos](#guide-42).

<a id="guide-27"></a>

### Açúcares, peptídeos e nucleosídeos

Abra `rule-20-biochemical.chemdoc`, pressione `Ctrl+K` e escolha **Nomenclatura → Bioquímica**. Confira cunhas, ordem dos resíduos e pontos de ligação em cada linha.

![① Bioquímica　② Selecionar　③ Inserir](figs/pt/bio.webp)

| Estrutura | Nome em chinês | Nome em inglês |
| --- | --- | --- |
| Nucleosídeo modificado | 2′-脱氧-2′-氟-5-碘-5′-O-甲基胞苷 | 2′-deoxy-2′-fluoro-5-iodo-5′-O-methylcytidine |
| Nucleotídeo cíclico | 腺苷-3′,5′-环磷酸 | adenosine 3′,5′-cyclic phosphate |
| Tripeptídeo cíclico | 环-(甘氨酰-丙氨酰-亮氨酰-) | cyclo(glycyl-L-alanyl-L-leucyl) |
| Aminoácido protegido | N-(苄氧羰基)-L-丙氨酸异丙酯 | propan-2-yl N-(benzyloxycarbonyl)-L-alaninate |

> [!NOTE]
> No primeiro exemplo, 5 pertence à base e 5′ ao açúcar. No segundo, as duas ligações éster do fosfato compartilham o mesmo fósforo. A estrutura pode manter os nomes sistemático e bioquímico.

<a id="guide-28"></a>

### Quando falta um nome

#### Um idioma ou nenhum nome

Leia o aviso da linha e selecione a estrutura inteira. Confira grupos R indefinidos, valência, revisões de importação pendentes, estereoquímica ausente e declarações conflitantes no registro.

#### Se o desenho parecer correto

- Açúcares e nomes bioquímicos exigem configuração e ligações corretas. Prévia em **Estrutura → Mais opções de nomenclatura → Ver nomes bioquímicos…**.
- Confira componente principal, contraíons e estequiometria. `CCN.Cl` pode representar cloridrato de etilamina. `C.Cl` não indica um cloridrato.
- A disposição não determina geometria nem proporção de solvente. Verifique a fonte e informe em **Dados**.

| Família | Exemplos aceitos | Conferir |
| --- | --- | --- |
| Nucleosídeos e nucleotídeos | 22 formas de bases, incluindo alguns derivados halogenados ou metilados. Certas formas desoxi, fluoro, O-metil e isopropilideno, mono a trifosfatos, bisfosfatos e fosfatos cíclicos 2′,3′ ou 3′,5′. | Estereoquímica completa do açúcar. Polifosfatos como ácido livre ou totalmente desprotonados. Uma espécie de contraíon em proporção correta (Li⁺, Na⁺, K⁺, Mg²⁺, Ca²⁺). |
| Aminoácidos e peptídeos | Ornitina, citrulina, homosserina, homocisteína, selenocisteína, selenometionina, norvalina, norleucina e algumas proteções terminais. Até 16 resíduos lineares ou 12 em ciclo cabeça-cauda. | Confira configuração, direção da ligação peptídica e proteções. Ainda há limites de ligação, ramificação, combinações e átomos. |

#### Referências incluídas

Consulte a regra 22 em `docs/naming-144-r22.md`. `docs/naming-guide.md` · `docs/naming-144.md` explicam o uso e oito casos da regra 21 em [Exemplos complexos](#guide-42). Em `docs`, `materials-r19.md`, `coordination-rule19.md`, `nucleosides-r19.md` tratam de materiais, complexos e nucleosídeos da regra 19. Pratique com `structure-and-naming.chemdoc`, `rule-17.chemdoc`.

Antes de enviar, confira o itálico de descritores estereoquímicos e localizadores de elementos em inglês. Alguns já são formatados na tela. Após copiar texto simples ou exportar TSV, confira na diagramação.

<a id="guide-42"></a>

### Exemplos complexos

Abra `rule-21.chemdoc` e use `Ctrl+K` → **Toda a tela** → **Sistemática**. Clique na linha e compare estrutura e nomes à direita.

![Ru²⁺ · κ²N,N′ · Se · P=S](figs/d-rule-21.webp)

Os dois N de cada ligante apontam para Ru²⁺, seis ligações de coordenação ao todo. Os anéis espiro compartilham um carbono, 3 e 9′. O biureto tem duas carbonilas centrais e arilas terminais diferentes.

| Nome em chinês | Nome em inglês |
| --- | --- |
| 三(4,4′-二苯基-2,2′-联吡啶-κ²N,N′)合钌(II)离子 | tris(4,4′-diphenyl-2,2′-bipyridine-κ²N,N′)ruthenium(II) |
| 螺[2-苯并呋喃-3,9′-硒杂蒽]-1-酮 | spiro[2-benzofuran-3,9′-selenoxanthen]-1-one |
| 1-(4-氟苯基)-5-(4-甲氧基苯基)缩二脲 | 1-(4-fluorophenyl)-5-(4-methoxyphenyl)biuret |
| 2-苯氧基-1,3,2-二氧磷杂环己烷 2-硫化物 | 2-phenoxy-1,3,2-dioxaphosphorinane 2-sulfide |
| 2′-O-乙基腺苷 | 2′-O-ethyladenosine |
| N⁴-苄基-2′-脱氧胞苷-3′,5′-环磷酸 | N⁴-benzyl-2′-deoxycytidine 3′,5′-cyclic phosphate |
| 甘氨酰-4-(三氟甲基)-L-苯丙氨酸 | glycyl-4-(trifluoromethyl)-L-phenylalanine |
| 1,2-二(辛酰基)-sn-甘油-3-磷酰胆碱 | 1,2-dioctanoyl-sn-glycero-3-phosphocholine |

#### Bioquímica

Em `rule-21-biochemical.chemdoc` escolha **Bioquímica**. Compare acima nucleosídeo modificado, fosfato cíclico e dipeptídeo. Selecione a fosfocolina de baixo. Mantenha a cunha do glicerol e as cargas no fosfato e N quaternário.

> [!TIP]
> `docs/naming-144.md` lista os oito nomes em chinês e inglês.

<a id="guide-77"></a>

### Localizadores e grupos

![① Localizadores e grupos　② Estrutura　③ Composto principal](figs/pt/guide-locants.webp)

1. Abra `aspirin.chemdoc`, pressione `Ctrl+K`, selecione o resultado e clique em ①.
2. Em ②, encontre a posição 1 ligada à carboxila e a posição 2 ao lado. Passe o ponteiro sobre o grupo acetiloxi em ③ e siga as ligações destacadas até o ponto de conexão.
3. Clique no grupo para fixar o destaque e clique de novo para soltá-lo. As marcas aparecem quando há correspondência com os átomos e ficam fora do desenho.
4. Com a ferramenta de seleção, aponte para um nome gerado ou um átomo. Clique duas vezes no nome e selecione um trecho para destacar os átomos correspondentes. Copie o novo nome na barra de status.

## Propriedades, registros e séries

<a id="guide-29"></a>

### Fórmula e identificadores

![① Dados químicos　② Fórmula　③ HRMS　④ Propriedades estimadas (RDKit)](figs/pt/chem.webp)
![Propriedades moleculares em tempo real](figs/pt/live-props.webp)

Abra `aspirin.chemdoc`, pressione `V` e clique duas vezes em uma ligação. Confira à direita em **Dados químicos** — C₉H₈O₄ · Massa molecular relativa 180.16 · Massa exata 180.0423 Da (valor copiado 180.042259 Da) · Grau de insaturação 6. A massa molecular relativa é adimensional. Copie a fórmula pelo ícone ao lado.

#### Composição

A massa molecular relativa usa pesos atômicos médios. A massa exata usa o isótopo natural mais abundante nos locais sem marcação. Sem marcas é a massa monoisotópica. Ambos os cálculos respeitam isótopos explícitos.

Use o índice de insaturação para uma única estrutura neutra. Confira à parte P ou S de alta valência e radicais. Grupos indefinidos podem deixar a composição incompleta. Sem a massa do nuclídeo, os dois cálculos de massa, HRMS e análise elementar são suspensos.

#### Identificadores

Selecione uma estrutura para copiar seu SMILES, InChIKey ou InChI. Clique em um InChI longo para expandi-lo. Se o desenho contiver várias estruturas independentes, escolha a que deseja examinar.

#### Propriedades estimadas (RDKit)

Compare cLogP, área de superfície polar topológica (TPSA, Å²), doadores e aceptores de ligações de H e ligações rotacionáveis. Registre as medidas à parte.

Escolha **Análise → Propriedades moleculares em tempo real**. Em `series.chemdoc` selecione a primeira estrutura e clique em **Fixar referência**. Passe à segunda com a seta para comparar a massa molar e a TPSA. Ao editar, apenas os valores atuais mudam. Trocar de documento limpa a referência.

> [!TIP]
> Se selecionar apenas setas, textos ou formas, verá os detalhes desses objetos. Selecione a molécula inteira para copiar a fórmula.

<a id="guide-30"></a>

### Massa e análise elementar

#### Copiar um modelo para íons

1. Selecione uma estrutura inteira e abra **Dados químicos → HRMS (m/z calculado)** à direita.
2. Escolha o íon observado. A massa exata da aspirina é 180.0423 Da. Os *m/z* calculados são `[M + H]⁺` 181.0495, `[M − H]⁻` 179.0350. Não substitua o *m/z* do íon pela massa neutra.
3. Copie a linha correspondente para o relatório. Confira ionização, aduto e carga. Preencha o espaço com o valor medido.

Os cálculos ESI comuns consideram a massa do elétron. Adutos de Na⁺, K⁺ e NH₄⁺ são candidatos. Em misturas, selecione apenas o íon ou a molécula de interesse.

**Grupo isotópico.** Com Pt ou vários Cl ou Br, o pico mais intenso pode diferir do monoisotópico. Compare intervalos e intensidades relativas, depois o *m/z* correspondente. O pico base, mais intenso do espectro, não identifica sozinho o íon alvo.

#### Análise elementar (cálc.)

Selecione a aspirina e abra **Análise elementar (cálc.)**. Confira C 60,00 %, H 4,48 % e O 35,52 %. Copie o modelo e insira os valores medidos. Confira a [proporção](#guide-64) em sais e solvatos.

> [!NOTE]
> Estruturas e campos são salvos separadamente. Após editar, confira análise elementar, lote e identificação preenchidos à mão.

<a id="guide-31"></a>

### Registros e campos

![① Dados　② Nome do campo　③ Valor do campo　④ Concluir](figs/pt/viewdata.webp)

1. Selecione uma molécula inteira. Ative **Exibir → Propriedades** se estiver oculto. Se só aparecerem propriedades de átomo ou ligação, enquadre toda a molécula de novo.
2. Digite `ASA-01` em **Nome do registro** no alto e pressione `Enter`. Ele vai na primeira linha MOL/SDF e no nome SMILES. O nome sistemático inserido na tela fica separado.
3. Em **Dados → Adicionar campo**, no nome do campo, use `Alt+↓` ou a seta para escolher `Batch` e digite `B01`. Adicione `Source`, `Purity` ou campo próprio. `Enter` insere linha. `Ctrl+Enter` ou **Concluir** conclui.
4. Use **Editar campos**. × limpa só o valor. Limpar o nome ou escolher **Excluir campo** exclui o campo e permite desfazer. Campos novos exigem nome. Exporte SDF, reabra e confira **Dados**.

Até 20.000 registros de 500 campos. Nome do registro, nome do campo e valor aceitam 500, 100 e 100.000 caracteres. Em caso de corte, limite ou omissão, confira a origem e divida o lote. Linhas vazias encerram campos SDF e são removidas dos valores na exportação.

<a id="guide-32"></a>

### Sais e agrupamento

![① Moléculas e grupos　② Mesclar registros　③ Remover registros (manter estruturas)…](figs/pt/record.webp)

Use `Ctrl+I` → `[Na+]` → `Shift+Enter` → `[Cl-]` e importe as duas linhas. Enquadre os íons, escolha **Estrutura → Moléculas e grupos** → **Mesclar registros**, informe `Salt-01` em **Nome do registro** e adicione `Batch` = `B01`. Os íons compartilham um registro sem ligação química.

| Objetivo | Ação e conferência |
| --- | --- |
| Componente e contraíons | Selecione um componente e escolha **Estrutura → Moléculas e grupos → Selecionar registro inteiro**. Confira se todos estão selecionados. |
| Campos diferentes | **Mesclar registros…** mantém pares idênticos uma vez. Resolva nomes manualmente. Escolha um valor ou **Manter tudo em campos por origem**. Confira o número de campos antes de **Mesclar**. |
| Separar componentes | **Dividir registro** costuma copiar nome e campos comuns para cada parte. Confira os nomes. Proporções de solvato e cocristal são removidas. A geometria exige um complexo intacto inequívoco. Outras declarações sem destino podem impedir a separação. |
| Manter o desenho | **Remover registros (manter estruturas)…** remove nomes, campos e vínculo de cada registro afetado inteiro. Estruturas e nomes inseridos ficam. Desfaça com `Ctrl+Z`. |

Uma ligação entre registros pode associar vários à mesma estrutura. Se só o principal for gravado, use **Mesclar…** ou **Mesclar primeiro…** na exportação. Confira os campos secundários.

<a id="guide-33"></a>

### Solvatos e declarações

**Solvente de cristalização.** Desenhe duas unidades idênticas do composto e uma água separada no mesmo registro. Selecione o registro, abra **Dados → Definir solvente de cristalização…**, marque **Água**, defina **Unidades do hospedeiro desenhadas** como 2 e clique em **Aplicar proporção**. Confira o campo abaixo. Para sais, conte a menor unidade de fórmula balanceada. O registro documenta a composição conhecida sem determinar a fase cristalina.

Escolha 1–3 solventes separados detectados e 1–23 unidades do composto, até 24 componentes reais. Também pode digitar `water 1; ethanol 1`. Os isótopos devem coincidir com o desenho. Água, Água pesada, Água marcada com oxigênio-18, Metanol, Etanol, Acetonitrila, Acetona, Tetraidrofurano, Dimetilsulfóxido, N,N-Dimetilformamida, Acetato de etila, Isopropanol, Tolueno, Éter dietílico, n-Hexano, Diclorometano, 1,4-dioxano.

Use **Dados → Adicionar campo** para declarações verificadas do registro todo. Copie os nomes no aplicativo ou manual offline. Prefira registros SDF inteiros.

| Nome do campo | Valor e limites |
| --- | --- |
| `OPENDRAW_SOLVATE` | `water 1/2` — uma água por duas unidades. |
| `OPENDRAW_PT_GEOMETRY` | Platina(II) quadrado-planar com dois ligantes NH₃ e dois haletos, `cis` ou `trans`. |
| `OPENDRAW_COORD_GEOMETRY` | `square-cis`, `square-trans`, `oct-cis`, `oct-trans`, `fac`, `mer`. Para três ligantes bidentados iguais aceitos, `delta` (Δ), `lambda` (Λ) indicam helicidade global e δ, λ os anéis quelatos locais. Use um só campo de geometria. |
| `OPENDRAW_COCRYSTAL` | Razão inteira mínima como `1/2` para 2 ou 3 componentes neutros em ordem alfabética do nome sistemático inglês gerado. Cada um 1–9, total ≤12. |
| `OPENDRAW_AXIAL_STEREO` | Um eixo biarila aceito, `Ra` ou `Sa`. |
| `OPENDRAW_SPIN_MULTIPLICITY` | Valor conhecido 1–9. Só é salvo, sem nome com spin. O número de elétrons desemparelhados não basta. |
| `OPENDRAW_OCCUPANCY` | `variable` — ocupação incerta, sem nome estequiométrico inteiro exato. |
| `OPENDRAW_MULTICENTRE` | `mu`, `eta`, `mu+eta` para pontes ou coordenação π. Guarde à parte átomos coordenantes e conexões. |

Use apenas uma das cinco últimas declarações por registro. Em conflito ou fora do escopo, guarde a referência e leia os avisos de nomenclatura.

<a id="guide-43"></a>

### Busca por subestrutura

Abra com `series.chemdoc` → `Ctrl+Shift+F` ou **Análise → Busca de subestruturas…**.

![① Consulta de subestrutura　② Buscar　③ Átomos encontrados　④ Selecionar correspondências](figs/pt/lab-search.webp)

1. Escolha **Toda a tela** e SMARTS. Em ① digite `c1ccccc1` e pressione `Enter` ou clique em ②. As seis estruturas devem corresponder.
2. Passe sobre a miniatura em ③ para ampliar. Átomos e ligações correspondentes ficam em azul-claro. Clique para selecionar a parte na tela.
3. Clique em ④ para selecionar tudo e confira antes de editar.

| Consulta | Exemplo |
| --- | --- |
| SMARTS | `[F,Cl,Br,I]` encontra halogênios em três estruturas. |
| SMILES | `COC` procura o fragmento éter C–O–C. |
| Opções sob o campo | Anel benzênico, Amida, Éster, Éster borônico, N aromático |

A contagem exclui átomos e ligações repetidos em cada estrutura. Até 512 caracteres e 128 átomos.

Com a janela fixa, ③ e ④ realçam temporariamente. Para editar, solte primeiro conforme [Visualização e propriedades](#guide-21).

<a id="guide-44"></a>

### Comparar propriedades

Abra `series.chemdoc`, limpe a seleção e escolha **Análise → Comparar propriedades moleculares…**.

![① Localizar estrutura　② TPSA　③ Exportar TSV　④ Filtros](figs/pt/lab-compare.webp)

1. Em ④ defina os filtros (Massa molar 150–180 g/mol, TPSA ≥ 40 Å²). Os limites são inclusivos e usam valores sem arredondamento. Restam as linhas 3 e 5.
2. Clique em ② para ordenar por TPSA e de novo para inverter. Passe por ① para ampliar e clique para localizar. Fórmulas diferenciam maiúsculas.
3. **Selecionar resultados**, cópia e exportação TSV ③ incluem todas as linhas filtradas. Para vários componentes, só aparecem valores calculáveis.
4. Após **Parar**, use **Recalcular** com os mesmos filtros. Copie ou exporte ao concluir.

| Coluna | Significado |
| --- | --- |
| M / Monoisotópico | Massa molar (g/mol) / Massa monoisotópica (Da) |
| cLogP / TPSA | Logaritmo decimal estimado do coeficiente de partição octanol/água / Área polar topológica (Å²) |
| HBD / HBA | Doadores de ligação H / Aceptores de ligação H |
| RotB / Rings / Ar rings | Ligações rotacionáveis / Número de anéis / Anéis aromáticos |
| Fsp³ | Fração de carbonos sp³ entre todos os carbonos |

<a id="guide-45"></a>

### Esqueleto comum e grupos R

Abra `series.chemdoc` e escolha **Análise → Análise de esqueletos e agrupamentos…**. Em ① selecione **Núcleo comum e grupos R**.

![① Modo de análise　② Escopo　③ R1　④ Localizar estrutura](figs/pt/lab-series.webp)

1. Em ② escolha **Toda a tela**. O núcleo comum de ácido benzoico fica azul-claro. R1 marca a substituição.
2. Passe sobre `F` / `OMe` em ③. Flúor ou metoxi fica destacado à esquerda. A dica exibe o SMILES original, como `CO[*:1]`. `[*:1]` liga ao ponto 1 do núcleo. H indica ausência de substituição.
3. Clique em ④ para localizar. A referência de ΔM fica abaixo. Copie a tabela ou salve TSV ou SVG.

#### Usar seleção como núcleo

Em uma molécula selecione parte dos átomos pesados conectados sem cortar sistemas de anéis. Reabra e escolha **Usar seleção como núcleo** em ②. Se não houver núcleo comum, reduza a série ou ajuste o núcleo.

Compare 2–64 moléculas individuais completas. A busca de núcleo aceita até 100 átomos pesados conectados por molécula. Expanda as abreviações primeiro.

<a id="guide-46"></a>

### Similaridade e grupos

Mantenha as seis moléculas de `series.chemdoc`. Em **Análise → Análise de esqueletos e agrupamentos…** mude para **Similaridade e agrupamento**.

![① Modo de análise　② Limite de agrupamento　③ Tᵢⱼ　④ T · ΔM](figs/pt/lab-cluster.webp)

1. Ajuste ② para 0,50. Os contornos na diagonal delimitam dois grupos. Linhas e colunas seguem a ordem dos grupos e mantêm os números das estruturas.
2. Passe sobre ③ para ver um par. Ao sair, volta a seleção anterior. Selecione com um clique ou as setas e localize com Enter. A similaridade T em ④ vale 1 na diagonal.
3. Eleve o limite para 0,60 e compare o número de grupos. **Exportar SVG…** salva a matriz e **Exportar TSV…** os valores.

A similaridade de Tanimoto mede a sobreposição de impressões de Morgan de raio 2. O agrupamento usa uma molécula central. Alguns pares do grupo podem ficar abaixo do limite. As impressões não distinguem todos os estereoisômeros.

<a id="guide-64"></a>

### Calcular a composição por proporção

![① Quantidade　② Composição　③ Copiar tabela](figs/pt/measure-ratio.webp)

1. Selecione uma estrutura completa. Moléculas independentes não são somadas automaticamente. Fixe uma referência nas [propriedades em tempo real](#guide-29) para comparar as diferenças.
2. Desenhe e selecione o etanol e a água. Em **Dados químicos**, abra **Calcular por proporção**. Em ① digite 2 e 1, respectivamente. Use inteiros de 1 a 99.
3. Confira C₄H₁₄O₃, a carga líquida e 110,0943 Da (valor copiado 110,094294 Da) em ②. Copie com ③. O desenho permanece intacto. Confirme a proporção de sais e solvatos na ficha da amostra.

<a id="guide-65"></a>

### Criar uma série com uma tabela de grupos R

![① Tabela de substituintes　② Colunas · Visualização　③ Inserir](figs/pt/series-table.webp)

1. Abra `series-sites.chemdoc` e selecione **Estrutura → Projeto de séries e polímeros → Gerar estruturas pela tabela de grupos R**. Em ① insira um composto por linha na ordem ID, R1, R2.

```
ID R1 R2
1a H H
1b F H
1c Cl H
1d Br H
1e OMe H
1f CN H
```

2. Confira OMe em 1e e CN em 1f em ②. Use ③ para inserir cópias e preservar o núcleo. Em **Substituir grupos**, marque os grupos terminais ligados por ligação simples. O asterisco em `*OC` indica o ponto de ligação.
3. Selecione o núcleo e use **Ajustar estrutura com a seleção fixa**. Clique com o botão direito em uma ligação simples fora do anel e use **Girar ao redor do ponto de ligação** para girar um lado. Depois de mover uma cópia, repita o deslocamento com Ctrl+D.
4. Selecione parte de um anel ou as duas extremidades de uma cadeia. Somente os outros átomos da mesma estrutura podem ser movidos. A estereoquímica é mantida.

<a id="guide-66"></a>

### Alinhar e comparar esqueletos

![① Referência　② Visualização　③ Aplicar](figs/pt/series-fit.webp)

1. Abra `series.chemdoc` e selecione **Estrutura → Projeto de séries e polímeros → Alinhar e comparar esqueletos**. Escolha #1 em ①. Os grupos fora do núcleo ficam destacados em ②. Em #2, trocar F por Cl aumenta a massa molar em 16,46 g/mol (ao passar o cursor 16,455 g/mol).
2. Se a série já estiver alinhada, ③ fica inativo. Gire uma molécula e tente de novo. A referência fica fixa. As demais moléculas giram e mudam de escala uniformemente. Verifique a estereoquímica se houver várias correspondências.
3. Localize os pares com **Verificar duplicatas e isômeros** e numere a série em **ID do composto**. Marque **Bloquear número** para manter um código existente.

<a id="guide-70"></a>

### Registrar lotes e conferir a HRMS

![① Lotes · HRMS　② Íon · m/z observado　③ Calculado　④ Aplicar](figs/pt/record-hrms.webp)

1. Abra `synthetic-record.chemdoc` e escolha **Análise → Fichas de compostos**. Todos os dados são simulados. Confira Demo-01 e o lote Demo-A em ①. Adicione um lote por repetição.
2. Em ② escolha `[M + H]+` e informe ESI e 153.054927. O valor calculado em ③ é 153.0546 (ao passar o cursor 153.054621), com desvio de +2,0 ppm. Confira a carga e o aduto.
3. Clique em ④ e salve o desenho. Após alterar a estrutura, verifique o vínculo com o registro antes de usar as medidas.

<a id="guide-80"></a>

### Enumeração e filtragem

![① R2　② Enumerar　③ SDF　④ Inserir seleção](figs/pt/guide-enumerate.webp)

1. Abra `pyridine-r.chemdoc` e escolha **Estrutura → Projeto de séries e polímeros → Enumeração e filtragem**. Mantenha `H F Cl Br` em R1 e digite `H F Me OMe` em ①.
2. Clique em ②. Pela simetria, as 16 combinações geram 15 estruturas distintas. Filtre por SMARTS ou por propriedades. Use **Substituição em um sítio** para comparar variações em um único sítio.
3. Marque as linhas para exportar em SDF com ③ ou inserir com ④. Salve a tabela em TSV e as duplicatas separadamente. O limite é de 4096 combinações por execução.

<a id="guide-95"></a>

### Diferenças estruturais

![① Referência　② Alteração　③ Todas as alterações　④ Exportar SVG…](figs/pt/guide-changes.webp)

1. Importe os dois bromoanisóis com Ctrl+I. Abra **Estrutura → Projeto de séries e polímeros → Diferenças estruturais** e escolha a referência em ①.

```
COc1ccc(Br)cc1
COc1cc(Br)ccc1
```

2. Clique nas ligações rompidas e formadas em ② para localizar o carbono ligado a Br. Volte com ③ e exporte o SVG em ④. A simetria permite várias correspondências. Para uma versão anterior, use **Histórico local → Comparar com a versão atual**.

<a id="guide-96"></a>

### Dados dos átomos

![① Nome do campo　② Valor do campo　③ Salvar](figs/pt/guide-dat.webp)

1. Em `aspirin.chemdoc` selecione o oxigênio da carbonila do grupo acetila. Abra **Dados dos átomos → Adicionar dados dos átomos**. Digite Site em ① e Acetyl C=O em ②. Clique em ③.

2. O desenho guarda grupos DAT. Em MOL ou SDF marque a opção de incluir dados atômicos e mantenha cada grupo no mesmo registro. Carregue consultas em **Busca de subestruturas…**.

3. Após Ctrl+E em CDX ou CDXML confira reagentes e mapeamento. Prefira CDXML para radicais e listas de elementos. Use RDfile com um RXN por etapa. Lotes, quantidades e disposição ficam no original.

<a id="guide-97"></a>

### Séries de compostos

![① Escopo　② Visão geral　③ Estrutura　④ Exportar figuras e tabelas…](figs/pt/guide-desk.webp)

1. Abra `ndi-series.chemdoc` e **Análise → Séries de compostos**. Em ① escolha o núcleo com R1 e R2. Compare nomes, propriedades e HRMS de três derivados em ②.

2. Marque as estruturas em ③ e exporte figuras e tabelas em ④. Os máximos medidos de absorção e emissão e Φ vêm de **Fichas de compostos**.

![① Prévia da estrutura　② R1, R2　③ Visualização　④ Adicionar linha](figs/pt/guide-derivatives.webp)

3. Clique em **Editar grupos R**. Conforme ① abaixo, digite Me e Et em ②. Confira as posições em ③ e adicione uma linha em ④. Use identificadores únicos, clique em **Inserir** e salve.

<a id="guide-98"></a>

### Exportar figuras e tabelas de uma série

![① Colunas　② Figuras　③ Exportar figuras e tabelas…](figs/pt/guide-figures.webp)

1. Abra `ndi-series.chemdoc`. Em **Séries de compostos**, marque as estruturas em **Visão geral** e abra **Figuras**. Defina o número de colunas em ① e confira os identificadores e a orientação em ②.

2. Clique em ③ e extraia o ZIP em uma pasta nova. Use os SVG para a diagramação e confira em `Compounds.tsv` a fórmula de cada identificador. Revise as colunas e as condições de medição antes de compartilhar os arquivos.

## Reações, rotas e estequiometria

<a id="guide-17"></a>

### Setas e condições

![Seta](figs/pt/arrowtools.webp)

![Condições](figs/pt/arrows.webp)
![Editar condições de várias etapas](figs/pt/conditions.webp)

1. Em uma área vazia, pressione `A`. Clique para inserir uma seta à direita ou arraste em passos de 15° (`Alt` para ângulo livre). Depois, arraste a ponta livremente ou com `Shift` para manter o passo. Ajuste também o comprimento e o ângulo à direita.
2. Com `V` selecione apenas a seta. À direita, use **Seta → Acima** → `THF` → `Ctrl+Enter`. Depois **Abaixo** → `25 °C, 2 h` → `Ctrl+Enter`.
3. Arraste a haste para mover e as pontas para ajustar comprimento e direção. Confira a centralização das duas linhas. Clique na mesma condição para editar. `Esc` cancela.
4. Arraste a condição sozinha para soltar. Excluir só a seta mantém os textos. Enquadre as duas legendas e a seta e escolha **Editar → Excluir** para excluir tudo.

Em uma seta reta, clique em **Condições…**. Acima, informe reagentes e catalisador. Abaixo, solvente, temperatura, tempo e rendimento. `60`, `2`, `85` geram 60 °C, 2 h, 85%. Aceita também `30 min`. O texto fica nas notas.

Escolha setas retas com `Shift`. Mesmo botão, depois [modelo](#guide-67) ou THF, 25 e 2. Confira cada etapa e clique em **Aplicar**. Por padrão, **Preencher apenas campos vazios**. Campos em branco, rendimentos e notas não mudam. `Ctrl+Z` desfaz o lote. Se as condições cobrirem um reagente, desmarque **Mover estruturas de reagentes sobrepostas** para mantê-lo no lugar. Se preciso, ajuste à mão.


| Notas → Seta | Uso |
| --- | --- |
| Seta de reação, Seta reversível ou de equilíbrio | Processo unidirecional, reversível ou em equilíbrio |
| Seta de ressonância, Seta de retrossíntese | Formas de ressonância ou retrossíntese |
| Seta curva (par de elétrons), Meia seta (um elétron) | Transferência de um par ou de um elétron |
| Sem reação, Seta tracejada | Sem reação ou outra via indicada na legenda |
| Equilíbrio para os produtos, Equilíbrio para os reagentes | A seta mais longa aponta o lado favorecido |
| Seta larga vazada, Inibição (⊣), Seta de dipolo | Fluxo, inibição ou polaridade da ligação |

Troque o tipo na lista. **Inverter sentido** inverte as pontas. Em curvas e anzóis, mova o ponto médio ou ajuste **Curvatura**. **Inverter curvatura** muda só a curvatura. Anzóis não têm botões de condição. Anote com `T`.

**Próxima etapa.** Selecione a estrutura. `Ctrl+→` cria seta e cópia editável à direita. A seta evita o texto. A cópia mantém as verificações. Use as quatro direções. [Rotas](#guide-62).

> [!TIP]
> Selecione uma seta de reação reta junto com um texto independente. Escolha **Definir como condição superior** ou **Definir como condição inferior**. Para soltar o texto, selecione a condição e escolha **Desvincular da seta**.

<a id="guide-47"></a>

### Balanceamento e rendimento

Abra `esterification.chemdoc` e selecione **Análise → Análise de reações → Tabela estequiométrica…**. Na ordem, aparecem ácido acético, etanol, acetato de etila e água.

![① Balancear　② Usado / obtido　③ Massa teórica (mg)　④ Rendimento (%)](figs/pt/lab-stoich.webp)

1. Confira os reagentes no início da seta e os produtos na ponta. Exclua solventes e catalisadores em **Papel**. Se necessário, use **Inverter reação** e clique em ①. Os quatro coeficientes são 1.
2. Escolha as unidades. Em ② insira **1 mmol** de ácido e **3 mL** de solução de etanol a **0,5 mol/L**. São 1,5 mmol de etanol, ou 1,5 equivalente. O ácido é o reagente limitante. Os equivalentes usam os mols do primeiro reagente limitante. O fator compara cada quantidade à sua necessidade estequiométrica. Aqui o etanol atinge 1,5 vez o necessário, com 50% de excesso.
3. Em ③ a massa teórica de éster é 88,11 mg. Com 75 mg isolados a 100% de pureza, ④ indica rendimento de **85,1%**. Deixe a massa de água em branco para omitir o rendimento.
4. As quantidades ficam na aba. Confira o intervalo, marque **Salvar com o desenho**, feche a tabela e salve o `.chemdoc`. Um novo intervalo substitui a tabela da etapa. Desmarcar remove as quantidades da etapa e pode ser desfeito. Antes de compartilhar, você pode apagar todas as quantidades. Guarde o original e o TSV. Versões anteriores não leem desenhos protegidos com tabelas. Compartilhe uma [cópia compatível](#guide-105).

Em mg ou g é possível informar a pureza. Em mL indique a concentração molar. O balanceamento verifica elementos, isótopos e carga. Se houver várias soluções independentes, informe os coeficientes à mão.

Clique na estrutura no início da linha para localizá-la. A tabela [é encaixada](#guide-21) e mantém os dados.

<a id="guide-48"></a>

### Mapear átomos da reação

Em `esterification.chemdoc` escolha **Análise → Análise de reações → Mapeamento de átomos…**. Confira a função de cada componente e compare átomos de mesmo número.

![① Mapeamento　② EtOH　③ EtOAc　④ Copiar SMILES da reação　⑤ Pares de átomos](figs/pt/lab-map.webp)

1. Se houver várias opções em ①, compare as ligações rompidas em laranja, as novas em azul e a tabela de alterações abaixo. A conectividade pode deixar dúvidas sobre a origem dos átomos.
2. Para manter o oxigênio do etanol no éster, clique no oxigênio ② à esquerda e depois em ③ à direita. Um ponto junto ao número indica a fixação. O 7 forma uma ligação com C 2.
3. Clique de novo no átomo fixado à esquerda para liberar o par ou use **Remover fixações** para recomeçar. Se faltarem produtos, marque **Permitir mapeamento parcial**.
4. Abra ⑤ para ver os pares. ↑ e ↓ mudam de linha, Espaço fixa ou libera e Enter localiza. Ajuste o zoom com + e −. Clique em ④ para copiar o SMILES da reação.

TSV contém alterações e pares, SVG o esquema. As fixações ficam disponíveis no mesmo escopo até editar ou fechar o documento. Salve os [mapeamentos importados](#guide-57) em `.chemdoc`.

**Exportar RXN…** grava as funções e o mapeamento atuais em RXN V3000. Exporte antes de fechar o documento para manter os pares fixados temporariamente.

<a id="guide-59"></a>

### Alinhar e organizar uma reação

Abra `esterification.chemdoc`. Pressione `V` e arraste o produto por uma ligação. Solte quando a guia tracejada coincidir com a seta. Mantenha `Alt` para mover livremente. Pressione `Shift` ao arrastar para fixar um eixo ou `Esc` para cancelar.

![O produto fica no eixo da seta. As marcas indicam espaços iguais nos dois lados do sinal +.](figs/snap-reaction.webp)

Exibir → Guias inteligentes também alinha bordas e linhas de base. Clique no canto das Réguas para alternar entre cm e pt. Arraste a interseção das Guias em cruz para definir a origem. Se preferir, ative Ajustar à grade. As guias não são exportadas.

Em `figure-text.chemdoc`, clique duas vezes na seta. Use `Ctrl+Shift+X` ou Estrutura → Desenhar reações → Organizar reação. Coloque os reagentes auxiliares acima da seta. Para várias etapas, veja [74 · Rotas de várias etapas](#guide-62).

![① Espaçamento　② Comprimento da seta　③ Aplicar layout](figs/pt/rx-arrange.webp)

Ajuste ① e deixe ② vazio para adaptar a seta às condições. Uma reação mais larga que a largura total é dividida em linhas. Confira os sinais + adicionados e as legendas inferiores. Clique em ③. `Ctrl+Z` desfaz toda a alteração.

<a id="guide-62"></a>

### Rotas de várias etapas

Abra `route.chemdoc`. As seis etapas estão em uma só linha e a barra de status avisa que excedem duas colunas. Clique nesse aviso ou pressione `Ctrl+Shift+X`.

![① Largura total　② Quebra de linha　③ Alinhamento　④ Alinhar sistemas de anéis iguais　⑤ Aplicar layout](figs/pt/route.webp)

1. Em ① escolha uma ou duas colunas ou uma largura própria. A rota é dividida em linhas dessa largura. **Sem quebra de linha** mantém uma só linha.
2. Em ②, escolha a posição da seta. **Seta no início da linha** inicia a próxima linha com a seta. **Ida e volta (serpentina)** alterna o sentido. **Manter linhas e colunas** preserva as quebras. Se uma seta de reação importada ficar sozinha em uma linha, ela passa a ligar as linhas na vertical.
3. Condições longas são divididas de preferência após vírgulas ou pontos e vírgulas. Desmarque **Quebrar condições longas** para manter uma linha.
4. Marque ④ quando houver correspondência única entre anéis de mesmo tamanho e orientação. Anéis benzênicos e anéis de seis membros fundidos, como no naftaleno, podem ter formas de Kekulé distintas se forem neutros e só contiverem carbono. A translação preserva as ordens de ligação. Clique em ⑤. Condições e nomes acompanham o desenho. `Ctrl+Z` desfaz a alteração.

Para organizar só uma parte, selecione antes suas estruturas e setas. Esquemas ramificados, convergentes e cíclicos mantêm a forma. Eles são alinhados, mas não divididos em linhas. Selecione todas as setas de reação. Na [edição em lote](#guide-67), marque **Organizar a reação ao aplicar** se disponível para ver a rota completa.

Para desenhar uma rota rapidamente, pressione `Ctrl+→` com uma estrutura selecionada e edite a cópia depois da nova seta. Ou pressione `Ctrl+I` e digite o [SMILES de reação](#guide-57) `A>agente>B>agente>C`.

<a id="guide-67"></a>

### Verificar rota de reação

![① Tabela estequiométrica…　② Fechar](figs/pt/route-check.webp)

1. Abra `linked-yield.chemdoc` e escolha **Análise → Análise de reações → Verificar rota de reação**. Em ①, confira funções e coeficientes na tabela salva. Sem tabela, parte-se de coeficientes iguais a 1. Subprodutos omitidos podem gerar avisos.
2. Mantenha **Salvar com o desenho** ativo e altere a massa de acetato de etila obtida de 75 mg para 70 mg. O rendimento passa de 85,1 % para 79,4 %. Confira em **Condições** e use **Usar rendimento**. A digitação manual desfaz o vínculo.
3. Feche com ②. **Modelos de reação** oferece rotas ramificadas, convergentes e paralelas. Substitua os marcadores e confira a disposição com Ctrl+Shift+X. Os modelos salvos excluem registros, tabelas e rendimentos.

Na [edição em lote](#guide-17), antes de digitar, escolha **Usar condições desta etapa** para copiar os campos comuns da etapa exibida. Cada etapa mantém rendimento e notas. Use **Modelos de condições** para salvar reagentes, catalisador, solvente, temperatura e tempo localmente. Clique na prévia para ampliar, role para examinar o desenho e clique novamente para ajustar à janela. Se também organizar a reação, `Ctrl+Z` desfaz o texto e o layout de uma vez.

> [!NOTE]
> Após a quebra de linha, confira os reagentes e produtos em **Verificar rota de reação**. Selecione uma seta e escolha **Etapa da seta selecionada** na planilha. Verifique a quantidade obtida e o rendimento.

<a id="guide-81"></a>

### Quantidades por etapa

![① Quantidade desejada　② Etapa 2　③ Métricas de massa　④ TSV　⑤ Salvar plano](figs/pt/guide-plan.webp)

1. Abra `stepwise.chemdoc` e escolha **Análise → Análise de reações → Quantidades por etapa**. Em ①, defina como meta 6 mmol do produto da etapa 2.
2. Em ②, verifique se o etanol vem da etapa 1. Os rendimentos de 80% e 75% resultam em 60% no total. Veja os insumos externos e as quantidades por etapa.
3. Compare AE, RME e PMI em ③. Com as proporções usadas e 1,5 g de outros insumos na etapa 2, o PMI é 4,90. Clique em ④ para exportar TSV e em ⑤ para salvar o plano no desenho.

<a id="guide-100"></a>

### Distribuição e comparação de rotas

![① Déficit　② Distribuição　③ Exportar TSV…　④ Salvar plano](figs/pt/guide-split.webp)

1. Abra `allocation.chemdoc`. Clique em ① em **Análise → Análise de reações → Quantidades por etapa**. Em ② são necessários 40 mg e 35 mg de um lote de 70 mg. Faltam 5 mg. Confira origem, lotes e massa real.

2. Veja rendimento total, AE, PMI e fator E em **Comparar rotas** e **Métricas de massa**. Exporte TSV em ③ e salve em ④. Em **Verificar rota de reação** confira **Centro de reação…**, marque a confirmação e use **Exportar etapas em ZIP…**.

3. Com Ctrl+Shift+X, ajuste a largura e ative **Reorganizar após editar**. Confira setas e condições após trocar um intermediário. Ajuste antes as travas em conflito.

## RMN e espectrometria de massas

<a id="guide-49"></a>

### Prever deslocamentos de RMN

Abra `spectra.chemdoc` e escolha **Análise → Previsão de RMN…**. Comece pela primeira molécula, o acetato de etila.

![① Estrutura　② Núcleo　③ Sobrepor　④ Frequência de observação　⑤ Sítio　⑥ Exportar análise de picos　⑦ Copiar deslocamentos](figs/pt/nmr.webp)

1. Escolha C₄H₈O₂ em ① e ¹H em ②. Mude para DMSO-d₆. Use ③ para sobrepor a previsão em CDCl₃. Azul indica o solvente atual e laranja a referência. Δδ é o valor atual menos o de referência.
2. Em ④ digite `600` e pressione Enter. A frequência converte ppm em Hz. Mude para ¹³C para definir sua frequência em separado.
3. Aponte para um pico azul ou laranja para ver o local em ⑤ e na estrutura. Na tabela use ↑ e ↓ para mudar de linha e ← e → para alternar entre espectros principal e de referência.
4. Use ⑥ para exportar o relatório SVG com estrutura, vista atual e tabela completa de picos. Para zoom e medidas, veja [Medir e exportar picos](#guide-50).
5. Use ⑦ para copiar os deslocamentos previstos do espectro principal em ordem decrescente de δ. Para ¹H o número previsto de prótons fica entre parênteses.

Para ¹H e ¹³C há CDCl₃, DMSO-d₆ e **Não definido**. Prótons trocáveis em DMSO-d₆ usam previsão geral sem diferença entre solventes. ¹⁹F e ³¹P usam modelos gerais. Veja erros e fontes em **Modelos e dados**.

<a id="guide-50"></a>

### Medir e exportar picos

No espectro de ¹H de [Prever deslocamentos de RMN](#guide-49) desative a sobreposição. A posição do ponteiro aparece no alto à direita. Perto de um pico, o local fica destacado à esquerda.

![① Medir distância　② Picos no intervalo　③ Δδ · Δν](figs/pt/nmr-tools.webp)

1. Com ① arraste do pico em torno de 1,97 ppm até 1,18 ppm. A diferença em ③ usa valores sem arredondamento. A 600 MHz, 0,7909 ppm equivale a cerca de 474,53 Hz.
2. Com ② selecione de 2,1 a 1,0 ppm. Contam-se os locais previstos e os núcleos, aqui dois locais e seis prótons.
3. Em **Configurações**, escolha a largura de linha e a guia do solvente. Em **Desdobramento**, escolha **Primeira ordem**. Clique duas vezes na linha de CH₂ do acetato de etila e meça o intervalo entre linhas vizinhas do quarteto (cerca de 7,1 Hz). Para ¹H há também **Simulação de spin**. Sem valores de J aplicáveis, só aparecem os centros.

Com foco no gráfico, + e − ajustam o zoom, ← e → deslocam, ↑ e ↓ ajustam a altura 1D, `[` e `]` mudam a vista e Home restaura. Clique no cabeçalho para ordenar. Enter centraliza o pico.

| Ação | Método |
| --- | --- |
| Zoom | Roda no ponteiro, caixa de zoom ou + e −. |
| Movimento e altura | Arraste com Shift ou o botão do meio. Alt e roda ajustam a altura 1D. |
| Foco e retorno | Clique duas vezes na linha. Volte com Vista anterior. Restaure com clique duplo no gráfico ou com Espectro completo. |
| Rótulos | Clique no ícone de etiqueta na barra de ferramentas. |
| Exportação | Tabela ou TSV para dados. SVG e relatório preservam as marcas. Volte ao zoom por caixa para apagá-las. O relatório inclui estrutura e todos os picos. |

<a id="guide-51"></a>

### Correlações 2D

Na janela de RMN, abra **2D** em ① e escolha o tipo de correlação. O eixo horizontal mostra os deslocamentos de ¹H e o vertical depende do tipo. Ambos usam ppm.

![① 2D　② HSQC　③ δ ¹H · δ ¹³C](figs/pt/nmr-2d.webp)

| Tipo | Condição para exibir um ponto |
| --- | --- |
| HSQC | ¹H e ¹³C ligados diretamente por uma ligação. |
| HMBC | ¹H e ¹³C separados por duas ou três ligações. |
| COSY | Prótons ligados a átomos pesados vizinhos, separados por três ligações. |

Para o acetato de etila em DMSO-d₆, escolha HSQC. Em ③ selecione a linha próxima de 4,12 / 60,4 ppm. O CH₂ do grupo etoxi fica destacado à esquerda. Aponte para ② e compare outros pontos. Trace uma caixa para ampliar os dois eixos.

Os pontos usam a conectividade e os deslocamentos previstos. O tamanho não indica a intensidade dos picos cruzados.

<a id="guide-52"></a>

### Padrão isotópico

Em `spectra.chemdoc` abra **Análise → Previsão do padrão isotópico…** e selecione a segunda molécula, o 1,2-dibromobenzeno.

![① Íon　② Resolução　③ Intensidade relativa mínima　④ m/z](figs/pt/ms.webp)

1. Escolha `[M + H]⁺` em ①, 60000 em ② e 0,5% em ③. Os três picos principais em *m/z* 234.8753, 236.8732, 238.8712 têm intensidades na proporção aproximada 1∶2∶1.
2. Em ④ leia *m/z*, intensidade relativa e componentes agrupados. O pico base vale 100%. O *m/z* monoisotópico no rodapé pode diferir do *m/z* do pico mais intenso.
3. Aumente o poder de resolução e amplie picos vizinhos para comparar a estrutura fina. Reduza o limite para ver picos fracos. Volte ao espectro completo, troque de íon e exporte a análise.

Com carga líquida, calcula-se o íon desenhado. Para moléculas neutras escolha aduto, desprotonação ou carga múltipla. A previsão cobre a distribuição isotópica e exclui íons fragmento. `[M − H]⁻` remove de preferência um H sem marcação ou, na falta dele, um ¹H explícito. D e T ficam de fora.

<a id="guide-71"></a>

### Comparar espectros e tabelas de picos

![① Importar espectros　② Absorção · Emissão　③ Normalizar · Exportar tabela de picos](figs/pt/measured-data.webp)

1. Em **Espectros medidos** de `synthetic-record.chemdoc`, marque as duas curvas simuladas em ②. Importe absorção e emissão em separado com ①. Use duas colunas TXT, CSV ou TSV, comprimento de onda em nm crescente ou decrescente e intensidade. Também são aceitos espectros JCAMP-DX contínuos em nm. Se a verificação de diferenças falhar, compare a linha indicada ao último valor da linha anterior.
2. A normalização em ③ só altera o gráfico. Aponte a curva para ler a intensidade original. Após clicar, use ← → para os pontos e ↑ ↓ para os espectros. Exporte valores originais, picos ou SVG. O ZIP contém um TSV de duas colunas por espectro e uma tabela de picos.
3. Os picos estão em 400 e 500 nm, com larguras à meia altura de 36 e 56 nm sobre linha de base zero. Confira composto, lote e condições antes de **Adicionar medição pelos picos**. O deslocamento de Stokes é 100 nm ou 5000 cm⁻¹.

<a id="guide-72"></a>

### Integrais de prótons e desdobramento de primeira ordem

![① Desdobramento de primeira ordem　② δ · Integral · J　③ Simular](figs/pt/j-lines.webp)

1. Em **RMN** de `synthetic-record.chemdoc`, confira 400 MHz, DMSO-d₆ e a integral 8 / 8. Confira prótons trocáveis e sobreposições no espectro original.
2. Expanda ①. Em ② digite por linha o deslocamento em ppm, a integral e J em Hz. `7.91 2 8.8` gera um dupleto separado por 0,022 ppm. Omita J para um singleto.

```
7.91 2 8.8
7.01 2 8.8
3.82 3
```

3. Teste apenas `7.20 2 8.4×2 1.2`. Em ③ aparecem seis linhas. Exporte posições e áreas relativas em TSV. São simulados os acoplamentos de spin ½ informados, sem efeitos de segunda ordem.

<a id="guide-84"></a>

### Simulação de spin

![① Ajustes　② Desdobramento　③ CH₂　④ Exportar análise de picos…](figs/pt/guide-spin.webp)

1. Abra `spectra.chemdoc` e escolha **Análise → Previsão de RMN…**. No espectro de ¹H do acetato de etila, abra ① e escolha **Primeira ordem** em ②.
2. Clique duas vezes na linha CH₂ em ③ para ampliar o quarteto. A distância entre linhas é de cerca de 7,1 Hz. Mude para **Simulação de spin** para examinar efeitos de acoplamento forte.
3. A simulação trata até 7 prótons por rede local. Redes maiores usam uma aproximação de primeira ordem para acoplamentos conhecidos. Exporte a análise dos picos em ④ e anote o solvente e a frequência.

<a id="guide-101"></a>

### Comparar espectros de RMN

![① Referência　② Átomo　③ Solvente　④ Vínculo　⑤ Exportar SVG…](figs/pt/guide-signals.webp)

1. Em `series.chemdoc` abra **Análise → Comparar espectros de RMN**. Escolha a primeira estrutura em ①, C2 em ② e CDCl₃ em ③. Corrija as correspondências em ④. Os dois núcleos acompanham o mesmo sítio.

2. Empilhe ou sobreponha. Arraste para ampliar e clique duas vezes para voltar. Δδ usa centros sem arredondar. O carbono da linha 2 resulta em +0,03 ppm. Use ⑤ para SVG e TSV para recalcular.

3. Na [previsão individual](#guide-49), escolha um sítio 1D, preencha **Atribuição do pico** e pressione Enter. Ative **Incluir atribuições** para incluir anotações.

## Propriedades em solução e fotofísica

<a id="guide-73"></a>

### Ajustar pKₐ por titulação e estimar log D

![① Ajustar pKₐ com dados de titulação　② pH e sinal　③ Ajustar pKₐ](figs/pt/titration.webp)

1. Abra **Análise → Dissociação e partição**, expanda ① e carregue `simulated-titration.tsv` com **Carregar dados…**. Em ② estão o pH e um sinal linear em função da fração da espécie.
2. Confira os dois patamares e clique em ③. O ajuste simulado dá pKₐ 4,65. Escolha **Usar valor ajustado** e informe pH 4,65 e log P 2. A fração neutra é 50 % e log D cerca de 1,70.
3. O modelo supõe um equilíbrio e a passagem apenas da espécie neutra à fase orgânica. Para bases, use o pKₐ do ácido conjugado. A estrutura permite estimar log P da forma neutra. Informe ou ajuste pKₐ separadamente.

<a id="guide-85"></a>

### Emissão e cromaticidade

![① Emissão e cromaticidade　② Espectro de emissão　③ Tipo de intensidade　④ Calcular　⑤ SVG](figs/pt/guide-emission.webp)

1. Abra `synthetic-record.chemdoc` e escolha **Análise → Análise fotofísica…**. Em ①, selecione **Emissão e cromaticidade** e clique em **Exemplo**.
2. Para seus dados, importe ou cole em ② duas colunas de comprimento de onda (nm) e intensidade. Escolha energia ou número de fótons em ③. Confira a linha de base e o intervalo e clique em ④. Com valores negativos após a correção, a integral preserva o sinal e o centroide e as coordenadas de cromaticidade ficam em branco. Confira o mínimo e a linha de base.
3. Com passo de 2 nm, o exemplo dá pico em 526 nm, FWHM de 86,9 nm, centroide de 530,7 nm e integral de 97,3. Escolha CIE 1931 para ampliar o diagrama com o ponto (0,267 / 0,552).
4. Passe o ponteiro para ver mais casas. Use ⑤ para SVG ou escolha TSV para obter os valores. Use seus próprios dados para incluir uma medição. Os exemplos servem para praticar.

> [!TIP]
> Também é possível abrir **Fichas de compostos → Fotofísica**. Confira as condições de aquisição e as unidades de intensidade da amostra e da referência.

<a id="guide-86"></a>

### Ajuste de tempos de vida

![① Curva de decaimento　② Unidade de tempo　③ IRF　④ Calcular　⑤ SVG](figs/pt/guide-decay.webp)

1. Abra **Fichas de compostos → Fotofísica → Ajuste de tempos de vida**. Insira o tempo crescente e a intensidade em ①. Em ②, selecione a unidade de tempo e de 1 a 3 componentes ou o modo automático.
2. Defina o intervalo e o fundo. Se tiver uma IRF, insira-a em ③ alinhada à curva de decaimento, com os mesmos intervalos uniformes e o mesmo número de pontos. Clique em ④.
3. Examine os resíduos e os erros padrão. No exemplo, o tempo de vida ponderado pela amplitude τA é de 2,37 ns e o ponderado pela intensidade τI é de 3,83 ns. Exporte o gráfico ou os dados em ⑤. Se o fundo ajustado por Poisson atingir o limite zero, os SE pressupõem fundo fixo em zero. Para uma exponencial, a faixa de perfil com ΔD = 3,84, quando disponível, indica apenas sensibilidade. Não é um intervalo de confiança.

<a id="guide-87"></a>

### Rendimento quântico relativo

![① Amostra　② Referência　③ n　④ Φref　⑤ Calcular](figs/pt/guide-quantumyield.webp)

1. Abra **Fichas de compostos → Fotofísica → Rendimento quântico relativo**. Insira a absorbância no comprimento de onda de excitação e a integral corrigida de fótons da amostra ① e da referência ②. Use as mesmas condições de aquisição.
2. Em ③, insira os índices de refração e, em ④, o rendimento percentual da referência. Use um ponto ou pelo menos três por série. Ajustar o intercepto exige pelo menos três por série.
3. Clique em ⑤. Para Φref = 55%, o exemplo dá Φ = 46,59%. SE reflete a incerteza das inclinações. Avalie a calibração e os efeitos do filtro interno separadamente. Com intercepto fixo, R² negativo indica erro maior que ao prever pela média. Confira o branco e o intercepto.

<a id="guide-88"></a>

### Stern–Volmer

![① Concentração e sinal　② Unidade de concentração　③ Supressão dinâmica　④ Calcular](figs/pt/guide-quenching.webp)

1. Escolha Stern–Volmer em **Fichas de compostos → Fotofísica**. Em ①, informe a concentração do supressor e a intensidade ou o tempo de vida para ao menos três concentrações distintas, incluindo zero.
2. Confira a unidade e o tipo de sinal em ② e clique em ④. O ajuste usa I₀/I ou τ₀/τ e fornece KSV em M⁻¹. Se R² for negativo com intercepto fixo, confira o branco e a faixa linear de concentrações.
3. Se houver evidência independente de supressão dinâmica, informe o tempo de vida sem supressor τ₀ (ns) em ③ e clique em ④ para obter kq. A linearidade por si só não identifica o mecanismo.

<a id="guide-102"></a>

### Prever pKₐ, log S e estrutura fina isotópica

![① Pela estrutura　② pH　③ Fração neutra　④ Exportar dados…](figs/pt/guide-estimate.webp)

1. Importe `O=C(O)c1ccccc1` com Ctrl+I. Em **Análise → Dissociação e partição**, ① estima pKₐ 3,7 e log S −1,3 para o ácido benzoico com intervalos de previsão de 90%.

2. Digite pH 3,75 em ② e leia a fração neutra em ③. Passe o mouse em pKₐ para ver o valor usado. Digitar substitui a previsão. Exporte em ④.

![① Resolução　② Gaussiano　③ Componentes agrupados　④ Exportar análise de picos…](figs/pt/guide-profile.webp)

3. Importe cafeína `Cn1cnc2c1c(=O)n(C)c(=O)n2C`. Em **Previsão do padrão isotópico** selecione [M + H]⁺, 30000 em ①, limite de 0,01% e **Gaussiano** em ②.

4. Clique duas vezes em *m/z* 196,0901 em ③ para ver quatro contribuições. Separe com **Isotopólogos**. Exporte o relatório em ④.

> [!NOTE]
> Abra **Método e campo de aplicação** para conferir os dados de entrada e o domínio de validade. Mantenha as previsões separadas das medidas.

<a id="guide-103"></a>

### Atribuir espectros

![① Espectro　② Tipo　③ Estrutura associada　④ Adicionar às fichas](figs/pt/guide-channels.webp)

1. Em `synthetic-record.chemdoc` abra **Fichas de compostos → Espectros medidos**. Informe o mesmo novo lote (por exemplo, Demo-B) e as mesmas condições para as duas curvas. Com **Importar espectros…** selecione `simulated-abs.tsv` e `simulated-em.tsv` juntos.

2. Marque ①, confira absorção e emissão em ② e escolha a mesma estrutura em ③. Após ④ marque as duas curvas e use **Adicionar medição pelos picos** para o deslocamento de Stokes. Para CIE 1931 marque só emissão. Clique em **Aplicar**. Confira os nomes de arquivos e os dados antes de compartilhar. [Unidades](#guide-118)

<a id="guide-118"></a>

### Unidades da intensidade de emissão

![① Dados e unidade original　② Tipo de intensidade](figs/pt/guide-q-units.webp)

1. Selecione emissão em Análise fotofísica. Para praticar, troque Intensity por `Emission (photons/s/nm)` na simulação `simulated-em.tsv`. Cole os dados em ①.

2. Confira Fótons em ②. W/nm indica potência espectral. Para counts ou a.u., consulte os ajustes do instrumento. A unidade original continua visível.

3. O cálculo CIE 1931 usa a energia dos fótons na conversão. 560 mAU e 0.56 AU indicam a mesma absorbância. Confira os valores e as unidades originais no TSV.

## Confôrmeros 3D e química computacional

<a id="guide-74"></a>

### Examinar e medir confôrmeros 3D

![① Coordenadas 3D do arquivo　② Confôrmero · Exibição](figs/pt/conformer.webp)

1. Abra `lactic-acid-3d.sdf` em **Análise → Confôrmeros 3D → Abrir arquivo 3D…**. A visualização das coordenadas dispensa complemento e mantém o desenho 2D intacto.
2. Arraste em ① para girar, use a roda para ampliar e Home para redefinir. Selecione 2, 3 ou 4 átomos em ordem para medir distância, ângulo ou diedro. Troque o confôrmero ou o estilo em ②.
3. Para gerar a partir de 2D, coloque a pasta `OpenDraw-3D` correspondente ao lado de `OpenDraw.exe`. Defina a estereoquímica. Os confôrmeros ETKDGv3 passam por otimização de campo de força. Compare ΔE apenas no mesmo cálculo. Sem indicação de R/S ou E/Z, os candidatos podem ser estereoisômeros distintos. A janela 3D oculta o ΔE do campo de força e desativa a exportação dos candidatos.

<a id="guide-117"></a>

### Recuperar as coordenadas 3D originais

![① MOL 3D original　② Marcar como revisado](figs/pt/guide-q-3d.webp)

1. Abra `lactic-acid-3d.sdf`. Em Revisão da importação no menu Estrutura, verifique cunhas, ligações duplas e grupos estereoquímicos. A tela mostra a projeção 2D.

2. Se houver cópia 3D, ① exporta a tabela de conexões e as coordenadas originais com novo cabeçalho e sem campos SD. Conserve o original. As edições do desenho não alteram a cópia.

3. ② só atualiza o estado da revisão. O grupo AND deixa a configuração absoluta indeterminada. Remova a cópia antes de compartilhar se necessário.

<a id="guide-83"></a>

### Orbitais moleculares

![① Fase gasosa　② HOMO　③ Energias dos orbitais　④ Exportar…](figs/pt/guide-orbital.webp)

1. Use o pacote com `OpenDraw-3D` e `OpenDraw-xTB`. Abra `dimethyl-ndi.chemdoc` e escolha **Análise → Orbitais moleculares**. Mantenha ① e clique em **Calcular**.
2. O cálculo GFN2-xTB de ponto único no confôrmero do campo de força fornece HOMO ≈ −11,49 eV e LUMO ≈ −9,59 eV. A diferença é de 1,90 eV. As cores indicam as fases do orbital.
3. Troque o orbital em ②. Arraste para girar e use a roda para ampliar as duas vistas. Abra ③ para conferir as ocupações. Recalcule após mudar o confôrmero ou o meio ALPB.
4. Em ④, escolha PNG, TSV, CUBE, XYZ ou um arquivo de entrada. Com **Importar arquivos…**, abra um registro do Gaussian ou ORCA. Confira os níveis da mesma etapa do cálculo.

> [!NOTE]
> As energias dependem do método, do confôrmero e do meio. A diferença HOMO–LUMO não fornece diretamente a lacuna óptica.

[SOMO](#guide-106)　[ESP](#guide-107)　[CUBE / Molden](#guide-108)　[XYZ](#guide-109)　[ALPB](#guide-110)　[ODMO](#guide-112)

<a id="guide-111"></a>

### Ponto único ou otimização da geometria

![① Tarefa　② Opções de cálculo　③ Variação do intervalo](figs/pt/guide-q-task.webp)

1. Importe `O` com Ctrl+I. Em Orbitais moleculares, use ① para escolher entre um ponto único com coordenadas 3D fixas e uma otimização que ajusta as posições. Ambos fornecem os orbitais da geometria final.

2. Ative Amostrar o potencial eletrostático em ② e otimize na fase gasosa. Em ③, o intervalo da água passa de 14.16 para 14.39 eV. Confirme o mínimo com um cálculo de frequências.

![① Orbitais para redesenhar　② Malha orbital　③ Arquivo de entrada](figs/pt/guide-q-formats.webp)

3. Escolha ① para redesenhar ou ② para a malha CUBE do orbital selecionado. Depois clique em Exportar. Esc fecha a lista.

4. ③ gera uma entrada de fase gasosa. Execute-a separadamente no Gaussian ou no ORCA.

<a id="guide-104"></a>

### Gaussian e ORCA

![① Química computacional　② Importar…　③ Prévia da estrutura　④ Tarefa　⑤ Exportar…](figs/pt/guide-external.webp)

1. Importe `O` com Ctrl+I. Em **Análise → Fichas de compostos**, escolha ①. Salve as coordenadas (Å) em `water.xyz`, importe em ② e confira ③.

```
3
H2O
O 0 0 0
H 0.964 0 0
H -0.24 0.92 0
```

2. Em ④ selecione otimização, PBE0, def2-TZVP, q = 0 e multiplicidade 1. Em ⑤ exporte GJF para Gaussian ou INP para ORCA. Para excitações verticais TD-DFT ou TDA, escolha um singleto de camada fechada em fase gasosa e indique o número de estados.
3. Execute esse programa à parte. Após o término normal, importe o `.log` ou `.out` completo em ②. Confira nas linhas indicadas a geometria, a carga, o spin total e os níveis HOMO / LUMO, SOMO ou α / β disponíveis. Clique em **Adicionar às fichas**, depois em **Aplicar** e salve.
4. Para ΔE (atual − referência), escolha uma referência com a mesma estrutura e os mesmos parâmetros. ΔG também exige otimizações convergidas em fase gasosa, todas as frequências de vibração positivas e o mesmo modelo térmico, temperatura e pressão. CSV / TSV em ⑤. [Orbitais](#guide-83)

> [!WARNING]
> A ficha contém um resumo. Guarde a saída. As coordenadas sozinhas não incluem energia. Verifique os modos para confirmar um mínimo. Recalcule se mudar a estrutura. Versões antigas podem rejeitar os novos campos.

<a id="guide-112"></a>

### Redesenhar orbitais de um registro

![① Verificar ODMO…　② Redesenhar orbitais](figs/pt/guide-q-replay.webp)

1. Calcule um ponto único em fase gasosa para `CCO`. Antes de fechar, [exporte o ODMO](#guide-111), clique em Adicionar às fichas e salve o desenho.

2. Escolha a entrada em Fichas de compostos → Química computacional e o arquivo `.odmo` em ①. Se houver correspondência, ② restaura a vista e os orbitais sem recalcular. Em caso de divergência, o registro permanece intacto.

3. Também é possível importar o arquivo na janela dos orbitais. SHA-256 verifica o conteúdo. Confira a origem separadamente e revise as coordenadas e os coeficientes antes de compartilhar.

<a id="guide-106"></a>

### Radicais e spin

![① spGFN2-xTB · α / β　② Multiplicidade　③ Canal de spin　④ Exibição e exportação](figs/pt/guide-mo-spin.webp)

1. Importe `[CH3]` com Ctrl+I. Em **Análise → Orbitais moleculares**, escolha spGFN2-xTB em ①. O radical metila é um dubleto. Confirme 2S + 1 = 2 em ② antes de calcular.
2. Alterne entre α e β em ③ e confira as ocupações e energias de cada canal. Abra ④ e escolha **Densidade de spin** à esquerda para ver a diferença entre as densidades eletrônicas.
3. No GFN2-xTB convencional, os dois spins compartilham os orbitais espaciais. A indicação SOMO exige ocupação simples. Se houver ocupações fracionárias, confira os valores.

> [!WARNING]
> A polarização de spin é limitada aqui a cálculos de ponto único em fase gasosa. Vários centros radicalares podem levar a diferentes spins totais. Confira a atribuição. O modelo emparelhado de 2S + 1 = 1 não descreve singletos de camada aberta.

<a id="guide-107"></a>

### Otimização da geometria e potencial eletrostático

![① Otimização　② Opções de cálculo　③ Amostrar o potencial eletrostático　④ Cargas atômicas e momento dipolar](figs/pt/guide-mo-esp.webp)

1. Importe `O` com Ctrl+I. Em **Análise → Orbitais moleculares**, escolha ① em fase gasosa com 2S + 1 = 1. Abra ②, marque **Amostrar o potencial eletrostático** e calcule.
2. ③ mostra os pontos do xTB na superfície de van der Waals, em vermelho para valores negativos e azul para positivos. Em **Exibição e exportação**, escolha **Átomos e ligações** à esquerda e ative **Rótulos de carga** e **Sentido do dipolo**.
3. Em ④, confira as coordenadas (Å), as cargas parciais (e) e o momento dipolar (D). A seta vai de − a +. O TSV inclui as coordenadas iniciais e otimizadas. O XYZ usa a geometria otimizada.

> [!NOTE]
> Após a convergência, é preciso analisar as frequências para identificar um mínimo. As cargas parciais dependem do método. Em sistemas carregados, o momento dipolar também depende da origem das coordenadas.

<a id="guide-108"></a>

### Leitura de CUBE e Molden

![① Unidade das coordenadas　② Tipo de dados　③ Isovalor　④ PNG…](figs/pt/guide-mo-file.webp)

1. No exemplo anterior, exporte o LUMO da direita como CUBE. Abra o arquivo `.cube` em **Orbitais moleculares → Importar arquivos…**.
2. Em ①, confira a unidade dos vetores dos eixos e da origem, bohr ou Å. Escolha ψ · MO em ② e ajuste ③ para ver a isosuperfície. Indique densidade eletrônica, ESP ou NTO apenas se a fonte confirmar.
3. Salve a imagem em ④. Em `.molden`, escolha o orbital após conferir spin, energia e ocupação. Só são aceitas algumas representações da base. Se Ene incluir ocupações ou for ambíguo, os valores originais aparecem sem eV.

> [!NOTE]
> A prévia é somente para leitura e preserva o desenho e os registros. O tipo altera o rótulo sem converter os valores. As linhas são estimadas por distância. Se a isosuperfície tocar a borda, amplie a grade original.

<a id="guide-109"></a>

### Complexos metálicos a partir de coordenadas

![① Importar arquivos…　② Multiplicidade　③ Carga total　④ Calcular](figs/pt/guide-mo-metal.webp)

1. Salve este exemplo (Å) em `cucl4.xyz`. Importe-o por ① em **Análise → Orbitais moleculares**.

```
5
CuCl4 demo
Cu 0 0 0
Cl 1.3 1.3 1.3
Cl 1.3 -1.3 -1.3
Cl -1.3 1.3 -1.3
Cl -1.3 -1.3 1.3
```

2. Defina ② 2S + 1 = 2 e ③ q = −2. Confira coordenadas, coordenação, estado de oxidação e spin. Marque as duas caixas e clique em ④. O MOL ou SDF 3D deve incluir todos os hidrogênios.

> [!WARNING]
> Somente complexos mononucleares compatíveis e cálculos de ponto único em fase gasosa. Essas coordenadas idealizadas não determinam a geometria estável nem o spin do estado fundamental.

<a id="guide-110"></a>

### Comparar confôrmeros e meios

![① Estrutura / Confôrmero　② Solvente　③ Exportar… TSV　④ Comparar níveis de energia](figs/pt/guide-mo-series.webp)

1. Importe `CCO` com Ctrl+I e abra **Análise → Orbitais moleculares**. Em **Opções de cálculo**, escolha **Todos os meios** e execute um cálculo de ponto único.
2. Use ① e ② para conferir o mesmo confôrmero de etanol em fase gasosa e nos seis solventes ALPB. Exporte o TSV em ③ e abra ④ para comparar os níveis (eV). A energia total é dada em Eₕ. A tabela mantém até 48 linhas. O gráfico mostra as 12 últimas. α e β permanecem juntos. O cancelamento descarta todo o lote novo.
3. Com **Todos os confôrmeros**, a numeração segue a ordem das energias iniciais do campo de força. Em **Exibição e exportação**, você pode escolher um só painel e fundo transparente para o PNG.

> [!NOTE]
> A janela pode reutilizar resultados nas mesmas condições. Exporte os dados antes de fechar. Confira método, carga, spin e geometria antes de comparar.

<a id="guide-113"></a>

### Níveis e cargas de fragmentos

![① Largura gaussiana　② Exportação　③ Intervalos adjacentes](figs/pt/guide-q-levels.webp)

1. Abra `dimethyl-ndi.chemdoc` e calcule um [ponto único em fase gasosa](#guide-83). Em Análise de cálculos → Distribuição de níveis, defina σ como 0.15 eV em ①. Pondere pelo número de orbitais ou pela ocupação.

2. Exporte TSV ou SVG com ②. A diferença HOMO–LUMO em ③ é de 1.8973 eV. A largura só afeta a curva. A integral gaussiana no intervalo exibido pode diferir um pouco da soma trapezoidal dos pontos exportados.

3. Em Cargas de fragmentos, insira `1, 2, 4-6` para somar as cargas parciais desses átomos. As cargas formais aparecem em separado.

<a id="guide-114"></a>

### Comparar geometria e ordens de ligação

![① RMSD após alinhamento　② Índices atômicos　③ Índice de Wiberg](figs/pt/guide-q-geometry.webp)

1. Após [otimizar a água](#guide-111), abra Geometria e ordens de ligação. ① indica a raiz do desvio quadrático médio das posições após remover a translação e a rotação globais.

2. Insira `2, 1, 3` em ②. O ângulo H–O–H passa de 104.0° para 107.3°. Dois índices medem uma distância e quatro medem um ângulo diedro.

3. Em ③, o WBO de O–H é 0.920. Pares sem dados ficam em branco. Com a amostragem ativa, Potencial eletrostático indica os quantis dos pontos da superfície.

<a id="guide-115"></a>

### Examinar os perfis dos orbitais

![① Colocalização　② Plano　③ Par de átomos](figs/pt/guide-q-profile.webp)

1. Abra Perfis de orbitais para HOMO e LUMO do [exemplo de níveis](#guide-113). ① vale cerca de 0.54 e indica a coincidência espacial das densidades orbitais. Não permite inferir a intensidade da transição.

2. Escolha XY, XZ ou YZ em ② e mova o controle deslizante. Insira `1, 2` em ③ para ver a densidade entre os núcleos. Exporte os dados em TSV ou a curva em SVG.

3. Níveis adjacentes separados por até 0.001 eV formam um grupo. Só se somam densidades de grupos completos. Use o mesmo passo de malha nas comparações.

<a id="guide-116"></a>

### Cargas de fragmentos entre confôrmeros

![① Exportar TSV　② Índices do fragmento　③ Variação de carga](figs/pt/guide-q-fragment.webp)

1. Importe `CCCCCC` com Ctrl+I. Em Opções de cálculo, escolha Todos os confôrmeros e calcule. Use a primeira linha como referência e mude de Agrupar por elemento para Cargas de fragmentos.

2. Insira `2, 3` em ②. Confôrmeros com a mesma origem e ordem atômica compartilham índices. Entre registros, especifique os átomos na ordem de elementos e isótopos da referência. Linhas em branco são ignoradas.

3. Leia Δq em ③ e salve com ①. Compare condições compatíveis. Diferenças de energia total também exigem a mesma molécula.

## Exportação, Office e MCP

<a id="guide-34"></a>

### Exportar figuras

![① Formato　② Escopo　③ Resolução da imagem　④ Fundo　⑤ Largura de saída　⑥ Exportar](figs/pt/export.webp)

A largura de saída começa no tamanho real. Selecione uma largura de coluna do estilo do documento ou digite de 0,1 a 200 cm, incluindo as margens. PNG, TIFF, PDF, SVG e EMF mantêm as proporções. Confira o menor tamanho de fonte, incluindo índices e expoentes, e o traço mais fino. O desenho original fica intacto. A resolução só altera o número de pixels na imagem rasterizada. Abra **Revisar figura** para definir os mínimos de texto e traço exigidos pela revista. Os índices aparecem em separado. **Localizar** retorna ao desenho. **Prévia em cinza** afeta apenas a prévia.

1. Limpe a seleção com `Esc` ou escolha **Toda a tela**. Para uma parte, enquadre todos os átomos, textos e setas, inclusive de outras moléculas ou registros.
2. `Ctrl+E` / **Arquivo → Exportar…** usa **Somente seleção** se houver seleção, senão tudo. Confira formato, escopo e prévia. Formato, resolução, fundo e agrupamento SDF ficam salvos após exportar.
3. Confira cm e coluna, pixels e dpi em PNG/TIFF, registros, linhas e perdas para estruturas. Clique em **Exportar…**, escolha local e nome e confira no destino.

| Formato | Uso | Opções e limites |
| --- | --- | --- |
| PNG `.png` | Revistas | 150, 300, 600 (padrão) ou 1200 dpi. Transparente ou branco. Acima de 12.000 px por lado, o dpi diminui. |
| TIFF `.tif` | TIFF exigido | Branco. Limites PNG. LZW sem perdas com dpi gravado. |
| PDF `.pdf` | Impressão | Uma página no tamanho escolhido. Fontes incorporadas, texto selecionável. Glifos ausentes viram imagem com aviso. |
| EMF `.emf` | Office | Tamanho físico escalável. Para clique duplo no Word ou PowerPoint para Windows use `Ctrl+J`. Veja [Editar no Word ou PowerPoint](#guide-37). |
| SVG `.svg` | Diagramação | Fundo branco ou transparente. Mantenha ou uniformize as fontes em **Texto SVG**. Desative **Converter em curvas** para editar texto no Illustrator ou no Inkscape. Os contornos fixam os glifos. |
| CDXML `.cdxml`, CDX `.cdx` | ChemDraw | Troca de estruturas, estilos, cores, colchetes e gráficos. CDX é binário. Prefira CDXML para radicais ou listas de elementos. Veja [Abrir e verificar arquivos do ChemDraw](#guide-58). Confira setas, texto e ligações. Em macrociclos conjugados, ligações duplas sem geometria definida podem aparecer cruzadas. |

**Exemplo.** Exporte todo `figure-text.chemdoc` em SVG branco. Confira setas, condições, rendimentos e sobrescrito ¹³C. Para PNG use 600 dpi e confira o dpi real. Dimensões sem arredondar podem diferir 1 px do cálculo com os cm exibidos. Se exceder, reduza o escopo ou use vetor. A grade é omitida.

`Ctrl+P` imprime. O desenho fica em tamanho real no centro de uma página A4 e só é reduzido quando não cabe. Escolha papel, orientação e tamanho na caixa de diálogo. Confira a prévia em **Arquivo → Imprimir…** antes de imprimir.

<a id="guide-35"></a>

### Trocar estruturas

![① Formato　② Agrupar registros　③ MOL](figs/pt/sdf.webp)

![① SDF　② Agrupar registros　③ MOL](figs/pt/sdfSplit.webp)

**Duas exportações do sal.** Selecione `Salt-01` de [Sais e agrupamento](#guide-32), exporte os dois SDF e reabra. **Por registro** gera 1 registro com Na⁺, Cl⁻, nome e lote. **Por componente conexo** gera 2 com `Batch`, sem nome do sal ou identificadores como CAS. O original permanece intacto.

| Formato | Uso | Opções e limites |
| --- | --- | --- |
| MOL `.mol` | Estruturas 2D | **Versão MOL → Auto / V2000 / V3000**. Uma tabela para todos os fragmentos. Um registro completo pode ter nome na primeira linha. Sem campos próprios, textos ou setas. |
| SDF `.sdf` | Bibliotecas e campos | **Versão MOL + Agrupar registros**. Preserve sais e misturas agrupados ou separe componentes. Sem textos nem setas. |
| SMILES `.smi` | Lotes | Uma linha por registro, nome opcional. Sem outros campos, layout ou coordenadas. |

**Quatro verificações antes da troca**

- V3000 para ligações de coordenação, certos grupos estereoquímicos, coordenadas longas ou mais de 999 átomos ou ligações após expandir abreviações e H necessários. Se V2000 bloquear, veja a prévia. **Auto** escolhe por registro.
- Em MOL/SDF, traços grossos, hachuras paralelas e tracejados viram simples. Cunhas e ondas podem ser mantidas. Anexe o original para os estilos.
- Para geometria e cocristais use registros SDF completos. Fragmentos podem perder nomes e IDs ou ser bloqueados. Em **Exportar estereoquímica**, confira o original e use **Cancelar** na dúvida.
- Nomes de consulta e IDs monitorados obsoletos são excluídos. Para nomes no desenho use **Nomes desatualizados → Gerar novamente** e confira, ou escolha **Excluir nomes desatualizados / Incluir nomes desatualizados** uma vez. Selecione o nome automático com a estrutura inteira. A seta inclui as condições vinculadas.

<a id="guide-36"></a>

### Área de transferência

![① Imagem　② Outros formatos](figs/pt/quick.webp)

Volte o foco à tela. Em campos de texto e dados, os comandos agem no texto em edição. A tela copia a seleção. Sem seleção, `Ctrl+C` e `Ctrl+J` usam todo o desenho.

A escolha **Copiar imagem → Imagem / Objeto editável** copia na hora e define o botão principal. **Outros formatos** copia texto. Os atalhos não mudam. Se a cópia valer só nesta página, tente de novo pela área de transferência do sistema antes de colar fora.

| Objetivo | Ação |
| --- | --- |
| Imagem fixa no Office | `Ctrl+C` / **Editar → Copiar imagem**. O Windows pode oferecer EMF e PNG juntos. O aplicativo de destino escolhe. |
| Cópia no OpenDraw | `Ctrl+C`, mude de página, aponte para o destino e use `Ctrl+V`. A estrutura interna tem prioridade, segue o comprimento de destino e fica selecionada em espaço livre próximo. Um registro inteiro ganha cópia independente. |
| Análogo na página | Selecione a estrutura de origem e use `Ctrl+D` (**Duplicar seleção**). O texto manual é copiado. O número automático fica no original. |
| Mover | `Ctrl+X` e `Ctrl+V`. Para manter os vínculos, arraste ou use as setas. Se o recorte falhar ou a seleção ou o desenho mudar, o original fica intacto. Sem seleção `Ctrl+X` só copia o desenho. |
| De outro aplicativo | Copie um desenho ChemDraw ou texto (SMILES, InChI, MOL, SDF, RXN, CDXML) e use `Ctrl+V` na tela. Só um bitmap não recupera a estrutura. `Ctrl+Shift+V` inverte na vertical. |
| → ChemDraw | `Ctrl+C` inclui formato editável do ChemDraw. Se aceitar só texto, use **Editar → Copiar como → Texto CDXML (ChemDraw)**. |
| Texto simples | Só texto, botão direito **Copiar texto**. Para estruturas use **Editar → Copiar como → SMILES / Texto MOL / InChI / InChIKey**. **Código SVG** exige átomos na seleção ou na tela. |

O SMILES copiado une fragmentos com pontos em uma linha. Exporte `.smi` para uma linha nomeada por registro. Ligações de coordenação, configurações relativas ou grupos indefinidos podem impedir IDs padrão. Use o documento nativo ou MOL/SDF adequado.

<a id="guide-37"></a>

### Editar no Word ou PowerPoint

![① Ativar　② Diagnóstico completo](figs/pt/office.webp)

1. Execute o OpenDraw para Windows em uma pasta fixa com sua conta normal. Em **Arquivo → Preferências… → Edição por clique duplo no Word / PPT…**, clique em **Ativar** e confira o caminho e o teste de inicialização. **Usar esta versão** também afeta objetos já incorporados. O primeiro `Ctrl+J` oferece **Ativar e copiar / Copiar só a imagem**.
2. Selecione estruturas e texto, use `Ctrl+J` / **Editar → Copiar objeto editável** e cole com `Ctrl+V` no Word ou PowerPoint para Windows. Para começar em branco, procure `OpenDraw 结构式` em Inserir → Objeto.
3. Clique duas vezes no objeto e confira no alto o documento de destino. Só o objeto pode ser editado. Abas, Novo e Abrir ficam indisponíveis. Arquivos de estrutura soltos são adicionados ao objeto.
4. Faça uma mudança visível. **Atualizar documento** ou `Ctrl+S` grava na hora. Fechar normalmente ou com **Fechar e atualizar o documento** também atualiza o Office. Para uma cópia `.chemdoc` use **Arquivo → Salvar cópia em arquivo…** / `Ctrl+Shift+S`.
5. Confira no Office, salve o `.docx` ou `.pptx` e reabra para testar o clique duplo antes de enviar. O destinatário também precisa da associação do OpenDraw para editar.

**Descartar alterações e fechar** mantém a última gravação, inclusive com `Ctrl+S`. Em erro de leitura, desconexão ou falha de gravação, salve primeiro uma cópia separada. Confira o documento do Office antes de incorporar de novo.

<a id="guide-38"></a>

### Diagnóstico do Office

| Sintoma | O que conferir primeiro |
| --- | --- |
| O Office trata como imagem | Copie de novo o original com `Ctrl+J` sem escolher **Copiar só a imagem** e cole. A associação não converte PNG, EMF ou SVG já colados. |
| Abre uma versão antiga | Após mover ou atualizar, confira ajustes, teste de início e **Detalhes** em **Arquivo → Preferências… → Edição por clique duplo no Word / PPT…**. Se necessário, feche o Office, abra a versão desejada no Explorador e escolha **Usar esta versão / Reativar**. |
| Só inferência, Office de 32 bits aponta para outra versão ou falha ao iniciar | Anote o aviso. Cole uma estrutura de teste em documento vazio e clique duas vezes antes do diagnóstico completo. |
| Abre após desativar | Após **Desativar**, o Windows pode usar a associação global. Confira o alcance. **Remover para todos os usuários…** exige direitos de administrador e afeta outras pessoas. |

Uma conta normal costuma bastar. Como administrador leia o aviso, pois ambas as associações podem mudar. Para imagens use `Ctrl+C`.

#### Diagnóstico completo…

> [!WARNING]
> **Salve o trabalho e o conteúdo necessário da área de transferência.** O diagnóstico substitui esse conteúdo por uma estrutura de teste e registra esta versão no lugar da anterior. O PowerPoint abre uma janela breve. Para conferir só caminho e estado, fique em **Arquivo → Preferências… → Edição por clique duplo no Word / PPT…**.

1. Abra **Ajuda → Diagnóstico do Word / PPT…** em janela normal ou **Diagnóstico completo…** nos ajustes. Leia os efeitos e clique em **Iniciar diagnóstico**.
2. Confira colagem, inserção, clique duplo, gravação, salvamento e reabertura. Com **Continuar em segundo plano** retorne pela Ajuda. Fechar não interrompe. Use **Parar** e aguarde a limpeza.
3. Distinga **Aprovado / Falhou / Não confirmado / Não executado**. **Inferido / Referência** não contam como êxito medido. **Copiar resultados · Abrir pasta de relatórios · Executar novamente**. O relatório compartilhável exclui documentos temporários do Office e logs locais detalhados.

<a id="guide-39"></a>

### Conectar um cliente MCP

Extraia todo o pacote MCP Windows x64 para uma pasta fixa. O OpenDraw pode ficar fechado. Execute no PowerShell na pasta que contém `runtime` e `mcp`.

```powershell
.\runtime\node.exe .\mcp\config.mjs
```

Apenas exibe a configuração local. Adicione `opendraw` a `mcpServers` mantendo os outros serviços. Comando e argumento usam `runtime\node.exe` → `mcp\server.mjs`. Após mover, gere os dois caminhos de novo. Oculte usuário e caminhos antes de compartilhar.

Se tiver o Codex CLI, use este comando na mesma pasta em vez de configurar à mão.

```powershell
codex mcp add opendraw -- (Resolve-Path .\runtime\node.exe).Path (Resolve-Path .\mcp\server.mjs).Path
```

Recarregue o serviço e confira as nove ferramentas. Copie nomes no aplicativo ou guia. Peça o nome de CCO e depois a fórmula e a massa. Ambas aceitam `{"format":"smiles","structure":"CCO"}`.

| Ferramenta | Entrada e resultado |
| --- | --- |
| `opendraw_name_structure` | Nome individual. Padrão `mode` = `systematic`, ou `biochemical`. CCO → 乙醇 / ethanol · `ruleVersion` = 22. |
| `opendraw_structure_from_name` | Use `{"name":"(S)-2-羟基丙酸"}` para obter a estrutura offline. O retorno costuma incluir `mol`. Quando é preciso preservar uma declaração de η⁵ ou de geometria de coordenação, o retorno inclui `sdf`. |
| `opendraw_analyze_structure` | Fórmula, carga, massa molar média e monoisotópica de CCO — `C2H6O` · 0 · 46.069 g·mol⁻¹ · ≈46.041865 Da. SMILES / InChI / InChIKey. `null` → `warnings`. O *m/z* inclui carga e massa do elétron. |
| `opendraw_create_document` | Use `"output":"chemdoc"`. Salve `structuredContent.chemdoc` sem alterações em UTF-8 como `.chemdoc`. Abra com `Ctrl+O`. |
| `opendraw_name_batch` | 1 a 16 `records`, modo por registro. Retorna resumo e `rows` na ordem de entrada. Veja [Nomenclatura em lote](#guide-40). |
| `opendraw_structures_from_names` | Envie nomes em chinês ou inglês em `names` e receba estruturas na mesma ordem. |
| `opendraw_analyze_batch` | Defina `tasks` para calcular propriedades, HRMS e deslocamentos previstos dos `records`. |
| `opendraw_spectra_batch` | Forneça `emission` e, se quiser, `absorption` para obter a integral, coordenadas CIE 1931 e picos. |
| `opendraw_reactions_batch` | Confira as etapas `rsmi` ou `rxn` e compare os átomos mapeados. |

<a id="guide-40"></a>

### Nomenclatura em lote

Envie estes argumentos para `opendraw_name_batch`.

```json
{
  "records": [
    {"format":"smiles","structure":"Cl[Mg]c1ccccc1"},
    {"format":"smiles","structure":"NCC(=O)NCC(=O)O","mode":"biochemical"},
    {"format":"smiles","structure":"C.Cl"}
  ]
}
```

Resultado esperado — `structuredContent` → `total` 3, `succeeded` 2, `failed` 1. A linha 1 é cloreto de fenilmagnésio e a 2 glicilglicina. A linha 3 traz `ok` = `false` por falta de nitrogênio básico para formar sal. `index` começa em 1. Um idioma basta para contar sucesso. Confira `names.zh`, `names.en`, `reasons`, `warnings` separadamente antes de citar.

**Limites e solução de problemas**

- Em `structure` use texto bruto. Para `smiles` uma linha sem nome, espaços ou CXSMILES. Para `mol` uma tabela completa até `M  END`. Para `sdf` um registro até `$$$$` com linhas vazias entre campos. Separe registros em itens do vetor.
- Por item, 256 átomos, 512 ligações e 4.096 caracteres SMILES. Tanto um MOL/SDF quanto o texto total do lote aceitam 131.072 unidades UTF-16. Erros de leitura ou nome podem ser por linha. Parâmetros inválidos, excesso total, cancelamento ou tempo esgotado afetam toda a chamada.
- Cada serviço aceita 2 cálculos simultâneos, 8 com a fila e 15 s por cálculo com espera. Cada solicitação ou resposta admite 2 MiB de JSON UTF-8. Se a fila encher, tente mais tarde. Reduza o lote se exceder o tempo ou o tamanho. Se faltarem ferramentas, confira a extração do pacote MCP e os dois caminhos absolutos.
- O serviço processa em memória local via stdio, sem escutar portas, ler diretamente tela, área de transferência ou caminhos ou salvar arquivos automaticamente. Com modelos em nuvem, o cliente controla transmissão e retenção de estruturas, campos SDF e resultados.

Com o Python 3.10 ou mais recente, execute `python -B python/example.py` na raiz do pacote MCP. Confira `ok`, `partial` e eventuais `errors` em cada linha. `app.document_text("CCO")` fornece o texto nativo. Se um lote falhar, `OpenDrawBatchError.completed` mantém as linhas já recebidas.

<a id="guide-68"></a>

### Áreas e exportação em lote

![① Adicionar seleção　② Nome do arquivo　③ Exportar ZIP　④ Aplicar](figs/pt/batch-pictures.webp)

1. Selecione um texto ou uma seta e abra **Editar → Pincel de formatação**. Escolha **Copiar formatação**, selecione os destinos ou use **Selecionar objetos do mesmo tipo** e depois **Aplicar formatação**.
2. Selecione uma molécula em `series.chemdoc` e adicione-a com ① em **Arquivo → Áreas e exportação em lote**. Em ② escolha `Figure 1`, PNG, 4,2 cm e 600 dpi. Confira o tamanho da fonte e a espessura das linhas na [verificação de figuras](#guide-34).
3. Use ③ para criar um ZIP com figuras e lista. Para manter as áreas, clique também em ④ e salve o `.chemdoc`. As áreas acompanham os objetos. Redefina a área se excluir seus objetos.

<a id="guide-69"></a>

### Salvar, restaurar e compartilhar cópias

![① Salvar instantâneo　② Apenas o documento atual　③ Abrir como cópia](figs/pt/snapshot.webp)

1. Em **Arquivo → Histórico e recuperação → Histórico local**, digite `Scheme A` em ① e salve. Selecione uma linha em ② para visualizar e use ③ para abrir em outra aba. As cópias manuais incluem registros experimentais e ficam até a exclusão. A opção automática mantém as últimas 10 por documento.
2. Mantenha o `.chemdoc` completo. Confira as omissões antes de **Salvar cópia compatível**. Versões antigas podem não abrir o original. Após importar CDX ou CDXML, confira o relatório e os pares de átomos.
3. No Windows, Ctrl+C copia uma imagem e Ctrl+J um objeto editável do Word / PPT. Confira os campos anexos. Registros experimentais, espectros e histórico local ficam de fora.

<a id="guide-82"></a>

### Comparar após reabrir

![① Formato　② Comparar após reabrir　③ Exportar…](figs/pt/guide-readback.webp)

1. Abra `aspirin.chemdoc`, pressione `Ctrl+E` e escolha CDXML em ①. Também é possível verificar CDX, MOL, SDF, RXN e SMILES.
2. Expanda ② e compare o original com a estrutura relida pelo OpenDraw. A aspirina tem 13 átomos pesados e 13 ligações. Confira também a estereoquímica, os grupos e os campos do registro.
3. Se houver diferenças, reveja o formato e o escopo antes de clicar em ③. Guarde o original `.chemdoc` e confira o layout no programa de destino.

**CDX / CDXML** Uma condição por lado pode ser editada com a seta se houver vínculo explícito e o texto estiver próximo e centralizado. Textos múltiplos ou ambíguos ficam no lugar. Na exportação, use **Comparar após reabrir** para conferir condições, estilos de texto e ordem das ligações cruzadas. Salve os valores da estequiometria e o plano de carga em `.chemdoc`.

<a id="guide-105"></a>

### Salvar cópia compatível

![① 1.0.43　② Salvar uma cópia](figs/pt/guide-compat.webp)

1. Confira a compilação e **Versão mínima** em **Ajuda → Sobre o OpenDraw**. A versão 1.0.44 pode ter várias compilações. Verifique o programa do clique duplo em **Diagnóstico do Word / PPT…**.

2. Mantenha o original de `reaction-worksheet.chemdoc`. Em **Arquivo → Salvar cópia compatível** leia as omissões, marque ① e clique em ②. A cópia 1.0.43 fixa a posição das condições. Estequiometria e mapeamento ficam no original. Reabra na versão de destino. Desenhos com cópia 3D, unidades espectrais ou campos de cálculo ampliados exigem uma compilação compatível como 2.0.0 16C. Use 16D para listas de elementos com carga ou para alinhar anéis automaticamente após a edição.

A cópia compatível não inclui os registros experimentais. Para preservar os [cálculos da estrutura anterior](#guide-104), guarde o original e abra-o no OpenDraw 2.0.0 ou posterior.

## Atalhos e ajuda

<a id="guide-41"></a>

### Ajuda e comentários

![① Localizar comando　② Manual ilustrado　③ Diagnóstico do Word / PPT](figs/pt/help.webp)

Escolha ① **Localizar comando…** ou pressione `Ctrl+Shift+P`. Pesquise por comando, ferramenta ou atalho. Experimente `B` para o anel benzênico e `Br` para bromo. Escolha com ↑ e ↓, execute com `Enter` ou saia com `Esc`.

**Ajuda → Atalhos e controles** (`F1`) lista gestos e permite ajustar teclas de átomos. Versão e licenças em **Sobre o OpenDraw → Licenças de terceiros**. Copie `OpenDraw-Manual.html` para outro computador e clique duas vezes para ler offline.

#### Referência rápida

| Tarefa | Atalho |
| --- | --- |
| Abas | `Ctrl+N` Novo · `Ctrl+O` Abrir… · `Ctrl+S` Salvar · `Ctrl+Shift+S` Salvar como… · `Ctrl+W` Fechar aba · `Ctrl+Shift+L` Buscar arquivo aberto |
| Exibir | `Ctrl+,` Preferências · `Ctrl+Shift+D` Perspectiva da estrutura · `Ctrl+Shift+P` Localizar comando |
| Arquivos e busca | `Ctrl+I` Importar · `Ctrl+Shift+N` Buscar estrutura por nome… · `Ctrl+Shift+F` Busca de subestruturas… · `Ctrl+E` Exportar… · `Ctrl+P` Imprimir… |
| Editar | `V` Selecionar · `Ctrl+A` Selecionar tudo · `Ctrl+D` Duplicar seleção · `Ctrl+X` Recortar · `Ctrl+V` Colar · `Ctrl+Z` Desfazer · `Ctrl+Y` Refazer |
| Office | `Ctrl+C` Copiar imagem · `Ctrl+J` Copiar objeto editável |
| Estrutura | `Ctrl+K` Painel de nomenclatura · `Ctrl+Shift+K` Organizar estrutura · `Ctrl+Shift+X` Organizar reação ou rota |
| Agrupar | `Ctrl+G` Agrupar · `Ctrl+Shift+G` Desagrupar · `Ctrl+←/↑/→/↓` Inserir seta e cópia |
| Exibir | `Ctrl+0` Ajustar à janela · `Ctrl+1` Tamanho real (100%) · `Ctrl+2` Ajustar à seleção · `Ctrl+3` Zoom por área · `Ctrl+4` Vista anterior · Espaço + arrastar |
| Texto | `T` Texto · `Ctrl+Enter` Concluir · `Esc` Cancelar · `Ctrl+H` Localizar e substituir texto · `Ctrl+Z` Desfazer lote |

#### Relatar um problema

Reproduza com exemplo incluído ou mínimo. Copie o erro de **Ajuda → Registro de erros…**. Os logs ficam locais, sem envio automático. Informe versão, passos, resultado esperado e real. Para nomes inclua estrutura, idioma, sistema e aviso. Antes de publicar no GitHub Issues remova usuários, caminhos, estruturas inéditas, campos e dados pessoais de relatórios.
