# thiagoalexandria.com.br

Blog pessoal sobre AWS, Kubernetes, Terraform, Linux e DevOps. Feito com Gatsby 5, posts em Markdown e deploy no Netlify.

## Rodar local

Precisa do Node 22.

```bash
npm install
cp .env.example .env   # preencha para a busca funcionar
npm run develop        # http://localhost:8000
```

Para testar a versão final: `npm run build && npm run serve` (http://localhost:9000).

## Variáveis de ambiente

| Variável | Para que serve |
| --- | --- |
| `GATSBY_ALGOLIA_APP_ID` | Aplicação do Algolia (pública) |
| `GATSBY_ALGOLIA_INDEX_NAME` | Índice da busca (pública) |
| `GATSBY_ALGOLIA_SEARCH_KEY` | Chave só de leitura (pública) |
| `ALGOLIA_ADMIN_KEY` | Grava no índice. Fica só no Netlify, contexto Production |

O índice é atualizado apenas no deploy de produção (`CONTEXT=production`). Build local e deploy preview nunca gravam nele.

## Onde mexer

- `posts/`: artigos. O nome do arquivo define a URL (`2026-03-20-meu-post.md` vira `/meu-post/`), então não renomeie um post publicado.
- `src/data/categories.js`: categorias, nomes e cores. Ao criar uma, inclua também em `static/admin/config.yml`.
- `src/data/series.js`: séries e ordem de leitura. A primeira aparece na home.
- `src/data/giscus.js`: comentários, guardados no GitHub Discussions deste repositório. Modere pela aba Discussions. O `giscus.json` define os endereços que podem exibi-los.
- `src/data/social.js`: links do rodapé e da página Sobre mim.
- `src/styles/`: cores dos temas em `global.css`, texto dos posts em `post.css`, código em `prism.css`.
- `/admin`: editor Decap CMS.
