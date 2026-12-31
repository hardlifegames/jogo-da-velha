# Jogo da Velha — Hardlife Games

Uma experiência responsiva e leve para jogar o clássico jogo da velha, sem instalação, login ou dependências externas.

**Jogar:** https://hardlifegames.github.io/jogo-da-velha/

## Modos
- **Solo:** você joga com X contra o computador. Fácil escolhe uma casa aleatória; Média prioriza vitórias e bloqueios; Difícil usa minimax e joga de forma ótima.
- **Dois jogadores:** partidas no mesmo dispositivo, alternando X e O.
- Antes de jogar, informe nomes opcionais. O placar da sessão acompanha as partidas atuais; zerá-lo não apaga o ranking. Os efeitos sonoros são opcionais.

## Ranking local
- Geral: junta as partidas solo e multiplayer de cada nome.
- Multiplayer: considera somente as partidas locais entre jogadores.
- Solo: considera somente partidas contra o computador, com detalhamento por dificuldade.
- Cada participante nomeado recebe 3 pontos pela vitória, 1 pelo empate e 0 pela derrota. Desempate: mais vitórias, menos derrotas, ordem alfabética.
- Mostra partidas concluídas, vitórias, empates, derrotas, percentual de vitórias, últimas cinco partidas, sequência atual, recordes consecutivos e estatísticas por adversário ou dificuldade.
- Nomes são identificados sem diferenciar maiúsculas/minúsculas. Dois jogadores locais precisam ter nomes diferentes se ambos forem informados. Os nomes e o histórico ficam apenas no armazenamento do navegador; o computador não entra no ranking.
- Partidas abandonadas e jogadores sem nome não são classificados. Os antigos totais anônimos não são atribuídos a perfis, porque não têm nomes ou histórico de resultados.
- Apagar os dados do navegador pode remover o histórico; não há sincronização entre dispositivos nem recuperação em servidor.

## Desenvolvimento
- `index.html`: telas e estrutura acessível.
- `assets/style.css`: layout responsivo, identidade visual e animações.
- `assets/game.js`: regras, IA, interface e controle da partida.
- `assets/ranking.js`: histórico, estatísticas e renderização do ranking.
- `tests/game.test.cjs` e `tests/ranking.test.cjs`: testes automatizados de regras, estratégia da IA, interface, persistência e rankings.

Abra `index.html` no navegador para jogar localmente. Execute os testes com Node.js 18 ou superior:

```sh
node --test tests/*.test.cjs
```

A publicação é feita automaticamente pelo GitHub Pages a partir da raiz da branch `main`. Não há servidor de partidas, telemetria ou multiplayer online.
