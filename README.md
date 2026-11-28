# Prato — calorias da família

App de contagem de calorias para uso da família. Ele roda no navegador e pode ser instalado na tela inicial do Android.

- Registro por voz, texto, busca, código de barras e foto da tabela nutricional
- Meta calculada por idade, sexo, altura, peso e atividade (Mifflin-St Jeor), com 2 g/kg de proteína, 1 g/kg de gordura e o restante em carboidrato
- Ajuste automático da meta pela tendência semanal do peso
- Lembrete de pesagem às 06:00 pelo celular
- Acesso só por convite, com aprovação do administrador

**Endereço:** https://kevyncosta.github.io/prato/

## Como funciona

| Parte | Onde roda |
|---|---|
| Telas do app (`index.html`) | GitHub Pages |
| Login, dados e regras de acesso | Firebase (plano gratuito): Authentication + Firestore |
| Lembrete das 6h | GitHub Actions (`.github/workflows/lembrete.yml`) + Firebase Cloud Messaging |
| Alimentos | TACO (NEPA/UNICAMP) embutida em `taco.js`, Open Food Facts e rótulos lidos pela família |

## Configuração do Firebase (uma vez)

1. Em https://console.firebase.google.com crie um projeto (o Google Analytics pode ficar desligado).
2. **Authentication** › Começar › Google › Ativar. Em *Configurações › Domínios autorizados*, adicione `kevyncosta.github.io`.
3. **Firestore Database** › Criar banco de dados › modo de produção, região `southamerica-east1`. Na aba **Regras**, cole o conteúdo de `firestore.rules` e publique.
4. **Configurações do projeto** › Geral › Seus apps › Web (`</>`). Copie o objeto `firebaseConfig` para `config.js`.
5. **Configurações do projeto** › Cloud Messaging › Certificados push da Web › Gerar par de chaves. Copie a chave para `vapidKey` em `config.js`.
6. **Configurações do projeto** › Contas de serviço › Gerar nova chave privada. No GitHub, em *Settings › Secrets and variables › Actions*, crie o secret `FIREBASE_SERVICE_ACCOUNT` com o conteúdo inteiro desse arquivo JSON. Esse arquivo é secreto: não coloque no repositório.

## Primeiro acesso e convites

- A primeira pessoa que entrar vira administradora. Entre você primeiro.
- Para convidar alguém: Perfil › Família › Gerar link de convite. O link vale 7 dias.
- Quem abre o link entra com a conta Google e espera a sua aprovação em Perfil › Família.
- Cada pessoa só vê os próprios dados. A base de alimentos (rótulos e códigos de barras lidos) é compartilhada.

## Instalar no Android

Abra o endereço no Chrome › menu ⋮ › **Instalar app** (ou *Adicionar à tela inicial*). Depois, no app: Perfil › **Ativar lembrete das 6h**.
