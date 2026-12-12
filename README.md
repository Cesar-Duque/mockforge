# MockForge

[![Verify and publish demo](https://github.com/Cesar-Duque/mockforge/actions/workflows/pages.yml/badge.svg)](https://github.com/Cesar-Duque/mockforge/actions/workflows/pages.yml) · [MIT](LICENSE)

Generate repeatable Brazilian Portuguese test fixtures with a .NET 10 API or directly in your browser. Use the same seed to reproduce a bug, or change it to try a new dataset.

**[Try MockForge](https://cesar-duque.github.io/mockforge/)** · [OpenAPI contract](https://cesar-duque.github.io/mockforge/openapi.json) · [Mobile preview](docs/mobile.png) · [Swagger preview](docs/swagger.png)

![MockForge generating synthetic users in the local API interface](docs/mockforge.png)

## Uso rápido

Na [versão pública](https://cesar-duque.github.io/mockforge/), escolha usuários, empresas, produtos ou pedidos. Ajuste a quantidade e os campos, depois clique em **Gerar dados**. Cada clique em **Gerar dados** sorteia uma nova semente por padrão. Para repetir o resultado, marque **Fixar semente**. Digitar uma semente também ativa essa opção. O botão de dado sorteia uma nova semente mesmo no modo fixo.

O navegador exibe até 100 linhas. **Copiar** e **Baixar** incluem todos os registros solicitados, até 1.000. A aba Tabela exporta CSV. Para testar os comandos cURL ou o Swagger, inicie a API local.

## Start the API

Docker with Compose is the only runtime prerequisite.

```sh
git clone https://github.com/Cesar-Duque/mockforge.git
cd mockforge
docker compose up -d --build
```

Open the [local generator](http://127.0.0.1:5190/) or [Swagger UI](http://127.0.0.1:5190/swagger/index.html). Set `MOCKFORGE_PORT` to override the host port. Run `docker compose down` to stop the local stack.

## Examples

```sh
curl "http://127.0.0.1:5190/api/generate?type=users&count=1&seed=42&fields=id,name,email"
```

```json
[{"id":1,"name":"Helena Alves","email":"user1@example.com"}]
```

```sh
curl "http://127.0.0.1:5190/api/generate?type=products&count=100&seed=42&format=csv" -o products.csv
```

### GET /api/generate

| Query | Accepted values | Default |
| --- | --- | --- |
| type | users, companies, products, orders | users |
| count | 1–1000 | 10 |
| seed | 0–2147483647 | random |
| fields | Comma-separated unique keys in output order | all |
| format | json, csv | json |

Use [GET /api/schemas](http://127.0.0.1:5190/api/schemas) for allowed keys. Invalid parameters return HTTP 400. Prices and totals use BRL. Order dates are fixed to 2025 for reproducibility. Names can repeat or coincide with real names. Email and web addresses use example.com. IDs restart at 1 in each batch.

## Architecture and tests

The local interface calls ASP.NET Core. GitHub Pages runs a JavaScript generator using the same catalog and 32-bit sequence. The public cURL button targets a local server on port 5190. No backend is hosted on Pages.

The local API is stateless and bound to loopback by Compose. It has no authentication or rate limiting. Keep it local unless you add deployment controls. The generator is intended for synthetic fixtures, never credentials.

With the API running, execute `node --test tests/api.test.mjs` using Node.js 24 or newer. The CI workflow runs the Docker service, compares both generators, verifies CSV and JSON, checks the API contract and rejects invalid queries before publishing the browser build. Dependabot checks NuGet, Actions and Docker weekly.
