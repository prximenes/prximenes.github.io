# pedrorafael.dev (`prximenes.github.io`)

Documentação e mapa completo das rotas (`/`) disponíveis no site pessoal hospedado via GitHub Pages em **https://pedrorafael.dev**.

---

## Páginas Principais

| Rota | Descrição | Arquivo |
| :--- | :--- | :--- |
| `/` | Página inicial (Pedro Rafael — Professor & Researcher) | `index.html` |
| `/about.html` | Sobre mim | `about.html` |
| `/courses.html` | Índice geral de disciplinas e materiais didáticos | `courses.html` |
| `/scientific.html` | Produção científica | `scientific.html` |

---

## Apps, Utilitários e Eventos

| Rota | Descrição | Arquivo |
| :--- | :--- | :--- |
| `https://study.pedrorafael.dev/` (`/pomodoro/`) | **Pixel Pomodoro** — App de Pomodoro em estilo pixel art com rádio lo-fi (5 canais, 100% sem direitos autorais), mini-game Cat Runner com ranking global (Cloudflare Worker + KV) e tema de Natal ([docs técnicas](pomodoro/README.md)) | `pomodoro/index.html` |
| `/relogio/` | **Relógio de Prova** — Relógio em tela cheia para projetor com troca automática de horários e sincronização de hora | `relogio/index.html` |
| `/contador/` | **Contador** — Página de contagem regressiva até a volta de Alexandre | `contador/index.html` |
| `/unicap-ia/` | **Oficina UNICAP** — IA como Ferramenta Pedagógica | `unicap-ia/index.html` |

---

## Disciplinas (`/courses/`)

### Análise de Algoritmos

| Rota | Descrição |
| :--- | :--- |
| `/courses/analise-de-algoritmos/` | Página inicial da disciplina |
| `/courses/analise-de-algoritmos/aula5-calc-complex-alg-iterativos-2/` | Aula 5: Complexidade de Algoritmos Iterativos II |
| `/courses/analise-de-algoritmos/aula6-complex-ED/` | Aula 6: Complexidade de Algoritmos e Estruturas de Dados |
| `/courses/analise-de-algoritmos/aula7-complex-alg-recursivo/` | Aula 6.b: Análise de Algoritmos Recursivos |
| `/courses/analise-de-algoritmos/aula7-intro-problemas-p/` | Aula 7: Introdução a Problemas P |
| `/courses/analise-de-algoritmos/polinomial-vs-exponencial/` | Simulador Interativo: Polinomial vs. Exponencial (Aula 7) |
| `/courses/analise-de-algoritmos/aula8-intro-problemas-np/` | Aula 8: Introdução a Problemas NP |
| `/courses/analise-de-algoritmos/aula8-demos/` | Índice de Demos Interativas (Aulas 8 e 9 — NP e Decidibilidade) |
| `/courses/analise-de-algoritmos/aula8-demos/sudoku.html` | Demo: Sudoku — Verificar vs. Resolver (Aula 8) |
| `/courses/analise-de-algoritmos/aula8-demos/mochila.html` | Demo: Mochila 0-1 — Verificar vs. Resolver (Aula 8) |
| `/courses/analise-de-algoritmos/aula8-demos/significado-np.html` | Demo: O que significa NP? (Aula 8) |
| `/courses/analise-de-algoritmos/aula8-demos/collatz.html` | Demo: Conjectura de Collatz (Aula 9) |
| `/courses/analise-de-algoritmos/aula9-decidibilidade/` | Aula 9: Decidibilidade |

### Arquitetura de Sistemas

| Rota | Descrição |
| :--- | :--- |
| `/courses/arquitetura-sistemas/` | Página inicial da disciplina |
| `/courses/arquitetura-sistemas/aula-containers-docker/` | Containers e Docker para Sistemas Distribuídos |
| `/courses/arquitetura-sistemas/aula-dns/` | Nomeação em Sistemas Distribuídos — DNS |
| `/courses/arquitetura-sistemas/aula-microsservicos/` | Fundamentos de Sistemas Distribuídos e Microsserviços |

### Computação Gráfica

| Rota | Descrição |
| :--- | :--- |
| `/courses/computacao-grafica/` | Página inicial da disciplina |
| `/courses/computacao-grafica/transf2d-p1/` | Transformações Geométricas 2D — Parte 1 |
| `/courses/computacao-grafica/transf2d-p2/` | Transformações Geométricas 2D — Parte 2 |
| `/courses/computacao-grafica/transf2d-p3/` | Transformações Geométricas 2D — Parte 3 |
| `/courses/computacao-grafica/transf3d-p1/` | Transformações Geométricas 3D — Parte 1 |
| `/courses/computacao-grafica/transf3d-p2/` | Transformações Geométricas 3D — Parte 2 |
| `/courses/computacao-grafica/transf3d-p3/` | Transformações Geométricas 3D — Parte 3 (Teoria) |
| `/courses/computacao-grafica/projeto-cubo-magico/` | Projeto 3D: Cubo Mágico (Three.js) |
| `/courses/computacao-grafica/projeto-cubo-magico/ex1-rotacao.html` | Exemplo 1 — Rotação Interativa (Three.js) |
| `/courses/computacao-grafica/projeto-cubo-magico/ex2-escopo.html` | Exemplo 2 — Grupos e Escopo (Three.js) |
| `/courses/computacao-grafica/projeto-cubo-magico/ex3-solar.html` | Exemplo 3 — Sistema Solar (Three.js) |

---

## Como rodar localmente

```bash
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000` (ou qualquer rota acima, ex.: `http://localhost:8000/pomodoro/`).
