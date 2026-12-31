# Jogo da Velha — Hardlife Games

Uma experiência responsiva e leve para jogar o clássico jogo da velha, sem instalação, login ou dependências externas.

**Jogar:** https://hardlifegames.github.io/jogo-da-velha/

## Modos
- **Solo:** você joga com X contra o computador. Fácil escolhe uma casa aleatória; Média prioriza vitórias e bloqueios; Difícil usa minimax e joga de forma ótima.
- **Dois jogadores:** partidas no mesmo dispositivo, alternando X e O.
- O placar é armazenado no navegador separadamente por modo e dificuldade. Os efeitos sonoros são opcionais.

## Desenvolvimento
- `index.html`: telas e estrutura acessível.
- `assets/style.css`: layout responsivo, identidade visual e animações.
- `assets/game.js`: regras, IA, interface e armazenamento local.
- `tests/game.test.cjs`: testes de regras, estratégia da IA e fluxos principais de interface.

Abra `index.html` no navegador para jogar localmente. Execute os testes com Node.js 18 ou superior:

```sh
node --test tests/game.test.cjs
```

A publicação é feita automaticamente pelo GitHub Pages a partir da raiz da branch `main`. Não há servidor de partidas, telemetria ou multiplayer online.
