# Guia de uso do TrainingApp

Como usar o app, tela por tela. Para as regras completas por trás dos números, veja [Como as contas são feitas](#como-as-contas-são-feitas).

- [Primeiros passos](#primeiros-passos)
- [Hoje](#hoje)
- [Planos](#planos)
- [Treino](#treino)
- [Resultado](#resultado)
- [XP, nível e sequência](#xp-nível-e-sequência)
- [Histórico](#histórico)
- [Corpo](#corpo)
- [Perfil e peso](#perfil-e-peso)
- [Configurações](#configurações)
- [Dúvidas comuns](#dúvidas-comuns)

## Primeiros passos

1. Baixe o APK na [página de versões](https://github.com/samuelmsilva2v/trainingapp-web/releases/latest) e instale. O Android pede para permitir a instalação de apps desconhecidos.
2. Crie a conta com o Google ou com e-mail e senha. Com e-mail, toque no link de confirmação, que vale 24 horas. Não chegou? Tente entrar e use "Reenviar link".
3. Crie um plano. O primeiro já fica ativo.
4. Na tela **Hoje**, toque em **Iniciar treino**.

A senha precisa de 8 caracteres ou mais, com letra maiúscula, minúscula, número e símbolo.

## Hoje

<img src="prints/02-hoje.png" width="220" alt="Tela Hoje com o próximo treino da rotação">

- **Próximo treino:** o dia seguinte da rotação do plano ativo. **Escolher outro dia** muda qual será feito, e a rotação segue a partir dele.
- **Treino em andamento:** o botão vira **Continuar treino** e abre no exercício em que você parou.
- **Último treino:** tempo, séries, carga e XP.
- **Corpo:** o grupo muscular que está parado há mais tempo.
- **Hora de se pesar:** só aparece com o lembrete de pesagem ligado.

## Planos

Um plano é uma rotação de dias (A, B, C...), sem dia da semana fixo: faltou na quarta, o treino B continua esperando.

<img src="prints/04-editor.png" width="220" alt="Editor do plano">

**Montar um plano**

1. Toque em **Novo plano** e dê um nome. O objetivo é opcional.
2. Cada aba é um dia. **+ Dia** cria outro; segure uma aba e arraste para mudar a ordem.
3. Toque em **Adicionar exercício** e marque um ou mais. A busca entende apelidos, como "voador", e grupos, como "bíceps".
4. Ajuste séries, repetições mínimas e máximas, carga alvo e descanso.
5. Toque em **Salvar plano**.

**Bom saber**

- **Carga** é todo o peso que você move em cada repetição, sem contar a barra:
  - Barra: some os dois lados. 20 kg de cada lado são 40 kg.
  - Dois halteres juntos: some os dois. Dois de 15 kg são 30 kg.
  - Unilateral ou alternado: o peso de um halter só, com as repetições de um braço.
  - Um halter seguro com as duas mãos: o peso dele.
- **Estrelas** mostram a dificuldade do exercício, de ★ a ★★★. Mais estrelas, mais XP por série.
- **Drop-set** transforma cada série em 2 a 4 etapas seguidas, com menos carga e sem descanso.
- **Criar exercício próprio** serve para o que não está no catálogo. Ainda não dá para editar nem apagar um exercício criado, então confira antes de salvar.
- **Compartilhar** gera um link com uma cópia do plano, sem as suas cargas. Quem recebe precisa do app e de uma conta para salvar.
- Só um plano fica ativo. **Ativar plano** troca, e cada um lembra em que dia parou.

## Treino

<img src="prints/06-treino.png" width="220" alt="Execução do treino com descanso">

1. As séries já vêm com as repetições e cargas do último treino. Ajuste o que mudou; o valor passa para as séries seguintes.
2. Terminou a série? Toque no círculo. O descanso começa sozinho, e dá para somar ou tirar 15 segundos, ou pular.
3. Repita até o fim. Na última série, o resumo abre sozinho; toque em **Finalizar e salvar treino**.

**Para mudar o treino**

- **⋮** no exercício: trocar, adicionar outro depois dele, reordenar ou remover. Trocar e remover só antes da primeira série concluída.
- **Exercício X de N**: abre a lista para pular para outro, arrastar ou remover.
- **Adicionar série** fica abaixo da tabela.

As mudanças valem só para esse treino. No fim, o app pergunta se você quer levá-las para o plano.

**Alvo.** É a carga que o plano pede. Ele fica verde quando você cumpre a progressão, por exemplo todas as séries no máximo de repetições, e aí a carga do plano sobe sozinha para o próximo treino.

**Sair sem terminar.** Feche o app à vontade: o treino continua salvo. O **X** no topo abandona: as séries feitas ficam no histórico, mas sem XP e sem avançar a rotação.

**Sem internet.** Um treino já iniciado continua funcionando, e dá para concluir; ele é enviado quando a conexão voltar. Para **iniciar**, é preciso ter internet. Abra o app com internet em até 24 horas do início do treino, ou ele não poderá ser salvo.

## Resultado

<img src="prints/08-resultado.png" width="220" alt="XP, nível e novos alvos do treino">

Depois de finalizar, o app mostra o XP e de onde ele veio, o nível, a sequência, os recordes, as cargas que subiram no plano, os grupos treinados, e os desafios e conquistas alcançados.

## XP, nível e sequência

**Como ganhar XP**

| O que você faz | XP |
| --- | --- |
| Concluir uma série | 6, 9 ou 12, pelas estrelas do exercício |
| Superar a mesma série do último treino | metade do valor da série a mais |
| Bater um recorde de carga | +25 |
| Manter a sequência | +5 por dia, até +50 |
| Cumprir um desafio da semana | +20, +35 ou +60 |
| Desbloquear uma conquista | +25 a +200 |

Só o **primeiro treino do dia com 3 séries ou mais** rende XP. Levantar mais peso não dá mais XP por si só; o que conta é o esforço e superar a si mesmo.

**Nível.** Sobe com o XP total, e cada nível pede um pouco mais que o anterior. O título acompanha: Dedicado (nível 5), Atleta (10), Veterano (20), Elite (30) e Lenda (50).

**Sequência.** Conta os dias em que você treinou. Descansar faz parte: até **2 dias seguidos** sem treinar não a quebram.

**Congelamentos.** Salvam a sequência quando ela ia quebrar, por mais 2 dias cada, e são usados sozinhos. Você ganha o primeiro com 7 dias treinados e o segundo com mais 14. Dá para guardar 2.

**Desafios da semana.** Três por semana, de segunda a domingo, um de cada dificuldade. Ficam no Perfil.

**Conquistas.** Também no Perfil, com o progresso de cada uma. Há três secretas, que só aparecem depois de desbloqueadas.

## Histórico

<img src="prints/09-historico.png" width="220" alt="Histórico de treinos">

- **Resumo** da semana ou do mês: treinos, tempo, séries e XP.
- **Detalhes dos exercícios** abre as séries de cada treino.
- **Apagar treino** fica dentro dos detalhes e não tem volta. O XP do treino sai; o de desafios e conquistas fica.

A **carga** do treino é a soma de quilos × repetições de todas as séries.

## Corpo

No Histórico, toque em **Corpo** para ver o mapa dos músculos. **Ver costas** vira o desenho, e tocar num músculo mostra os exercícios e as cargas dele.

- **Frequência:** há quantos dias cada grupo não é treinado. Até 4 dias está em dia, de 5 a 7 é o mínimo, 8 ou mais está parado.
- **Volume:** quantas séries por semana cada grupo recebeu no período. De 10 a 20 é a faixa usual para crescer.

Um exercício conta também para os músculos que ajudam: no supino, cada série vale 1 para o peito e meia para ombros e tríceps. O botão **Como os grupos são contados** explica com as fontes.

## Perfil e peso

<img src="prints/10-perfil.png" width="220" alt="Perfil com nível, sequência e peso">

Toque na sua foto, no topo, ou na aba **Perfil**. Ali ficam nível, sequência, congelamentos, desafios, conquistas, nome, foto e gênero (que muda a saudação e o desenho do corpo).

**Registrar o peso**

1. Em **Peso corporal**, toque em **Registrar**.
2. Informe o peso e a data. Vale uma pesagem por dia; outra no mesmo dia substitui.

Pese-se sempre nas mesmas condições: de manhã, em jejum, depois do banheiro. A partir de 5 pesagens aparece a **tendência**, uma média que ignora a oscilação do dia a dia. Olhe mais para ela do que para o número de hoje.

## Configurações

A engrenagem fica no topo do Perfil.

| Opção | O que faz |
| --- | --- |
| Tema | Escuro ou claro |
| Passo da carga | Quanto o +/− anda: 1, 2,5 ou 5 kg |
| Salvar mudanças do treino no plano | Ligado, leva as mudanças para o plano sem perguntar |
| Aviso de fim do descanso | Notificação quando o descanso acaba, mesmo com a tela bloqueada |
| Treino em andamento | Notificação fixa com o tempo do treino |
| Lembrete de treino | Aviso nos dias e no horário escolhidos, menos no dia em que já treinou |
| Lembrete de pesagem | Card na tela Hoje a cada 7, 15 ou 30 dias |
| Conta | Trocar senha, sair e excluir a conta |
| Rever tutorial | Mostra de novo as dicas de cada tela |
| Reportar bug ou sugestão | Envia um relato, com até 2 imagens |
| Buscar atualizações | Confere se há versão nova |

## Dúvidas comuns

**Treinei e não ganhei XP.** O treino teve menos de 3 séries concluídas, foi abandonado ou não foi o primeiro do dia.

**Por que não ganhei recorde na primeira vez que fiz um exercício?** Ainda não havia marca para bater. A partir do segundo treino, vale.

**Meu treino passou da meia-noite. Conta em que dia?** No dia em que você o concluiu.

**O aviso do descanso chega atrasado.** Permita "Alarmes e lembretes" para o TrainingApp nas configurações do Android.

**Parei de receber o lembrete de treino.** Os avisos são agendados para 14 dias e se renovam quando você abre o app.

**O app não abre sem atualizar.** Toda versão nova é obrigatória. Um treino em andamento continua salvo durante a atualização.

**Posso registrar um treino que já fiz?** Não. O treino é registrado enquanto acontece.

**Troquei de celular. Perco algo?** Não, basta entrar na mesma conta. Só ficam no aparelho antigo as preferências de treino e de notificação e um treino ainda não enviado.

**Excluir a conta apaga tudo?** Sim, para sempre: planos, treinos, pesagens, XP e conquistas.

## Como as contas são feitas

As regras completas ficam na documentação da API:

- [Planos e treino](https://github.com/samuelmsilva2v/trainingapp-api/blob/master/docs/treino.md): rotação, drop-set, carga alvo e sincronização
- [Gamificação](https://github.com/samuelmsilva2v/trainingapp-api/blob/master/docs/gamificacao.md): XP, nível, sequência, desafios e conquistas
- [Histórico, corpo e peso](https://github.com/samuelmsilva2v/trainingapp-api/blob/master/docs/historico-corpo-e-peso.md)
