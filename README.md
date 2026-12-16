# Site Esquadrias Mineirense

Site de uma página (`public/index.html`) publicado na Cloudflare.
Cada envio (push) na branch `main` publica o site automaticamente.

## Contagem de visitas e cliques

O `src/worker.js` conta, sem nada visível no site: visitas por página, pessoas por dia,
cliques no WhatsApp/Instagram/mapa/avaliação e aberturas do portfólio em PDF
(inclusive pelo atalho `/portfolio`). Robôs e prévias de link não contam.

- Relatório: `https://esquadriasmineirense.com.br/api/stats?k=CHAVE&dias=30` (a chave fica com a empresa; o repositório guarda só o hash).
- Para não contar as próprias visitas, abra uma vez no celular/computador: `https://esquadriasmineirense.com.br/?naoconta` (desfaz com `?conta`).
- Painel visual: `https://esquadriasmineirense.com.br/painel/#CHAVE` (a chave fica salva no aparelho; depois basta abrir `/painel/`). Atualiza sozinho a cada minuto e mostra também cidade, celular/computador e horários.
