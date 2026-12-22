# mobile/ — a casca do Spot (Expo)

O que vale está no `CLAUDE.md` da raiz do repositório (seção "A casca nativa",
"Widgets" e "Como mudar algo com segurança", item 4). Este arquivo antigo, de
22/09/2026, falava de uma máquina emprestada e de uma pasta que não existe mais;
foi trocado em 22/12/2026 porque mandava qualquer sessão aberta aqui no caminho
errado.

Lembretes daqui:
- Mudança em `mobile/*.js` vai por EAS Update (por runtime); `app.json`, `eas.json`
  e biblioteca nativa só com build nova: anote em `proxima-build.md`.
- Antes de subir: `npx eslint .` e `npx expo export --platform ios` aqui dentro.
- Token da Expo em `build.ps1` (fora do git): pedir ao Lucas antes de usar.
