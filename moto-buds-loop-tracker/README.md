# Monitor de preço: Moto Buds Loop (Sound by Bose)

Coleta diária e anônima do preço do fone Motorola Moto Buds Loop (verde) em três lojas:

| Loja | Página | Como é lida |
|---|---|---|
| Motorola (oficial) | https://www.motorola.com.br/fone-de-ouvido-moto-buds-loop/p | API pública de catálogo (VTEX); o preço Pix vem das condições de pagamento |
| KaBuM! (vendido pela Magalu) | https://www.kabum.com.br/produto/911198/fone-de-ouvido-sem-fio-moto-buds-loop-by-bose | JSON embutido na página |
| Amazon | https://www.amazon.com.br/dp/B0FNS185R2 | Chromium headless em contexto novo |

Casas Bahia e Magazine Luiza bloqueiam acessos automatizados vindos de servidores na nuvem (HTTP 403), por isso ficaram de fora.

## Anonimato
- `curl` roda sem cookie jar: nenhum cookie é enviado nem guardado.
- O navegador usa um contexto novo a cada execução (perfil vazio, sem login) e o descarta no fim.
- A coleta roda numa sessão de nuvem nova a cada dia, sem nada da sua navegação.

## Rodar manualmente
```
node track.js
```
Imprime um JSON com um registro por loja (`pix`, `card`, `list`, `available`, `seller`).

## Agendamento e alerta
Uma tarefa agendada no Claude roda todo dia às 10h15 (horário de Brasília). Ela executa `track.js`,
grava os registros no painel e manda uma notificação push no celular quando o menor preço do dia
fica abaixo do menor preço da coleta anterior. A tarefa nunca compra nada.

O código do painel fica em `dashboard/index.html`.
