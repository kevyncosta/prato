// Envia o lembrete de pesagem para quem ativou e ainda não registrou o peso de hoje.
// Roda no GitHub Actions (veja .github/workflows/lembrete.yml).
import admin from 'firebase-admin';

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
if (!sa.project_id) { console.log('Secret FIREBASE_SERVICE_ACCOUNT não configurado; nada a fazer.'); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(sa) });
const db = admin.firestore();
const APP_URL = process.env.APP_URL || 'https://kevyncosta.github.io/prato/';

const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
const manual = process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' && process.env.ORIGEM !== 'agendado';
// Só faz sentido lembrar de manhã (pesagem em jejum). Fora da janela, não envia.
if (!manual && (hm < '05:50' || hm > '09:30')) { console.log(`São ${hm} em Brasília: fora da janela 06:00–09:30, nada a fazer.`); process.exit(0); }

const users = await db.collection('users').where('reminder', '==', true).get();
let enviados = 0;
console.log(`${users.size} pessoa(s) com lembrete ligado.`);
for (const u of users.docs) {
  const tokens = u.get('fcmTokens') || [];
  if (!tokens.length) { console.log(u.id.slice(0, 5) + '…', 'sem celular cadastrado'); continue; }
  const pesado = await db.doc(`users/${u.id}/weights/${hoje}`).get();
  if (pesado.exists && !manual) continue; // no teste manual envia mesmo assim
  // o agendamento roda várias vezes por manhã: registro à parte (o app não mexe nele) para mandar só uma vez por dia
  const marca = db.doc(`users/${u.id}/meta/lembrete`);
  if (!manual && (await marca.get()).get('enviado') === hoje) continue;
  const nome = (u.get('name') || '').split(' ')[0];
  const res = await admin.messaging().sendEachForMulticast({
    tokens,
    data: {
      title: `Bom dia${nome ? ', ' + nome : ''}! Hora de se pesar`,
      body: 'Em jejum, depois de ir ao banheiro. Toque para registrar.',
      link: APP_URL + '#peso',
      tag: 'peso-' + hoje
    },
    webpush: { headers: { Urgency: 'high', TTL: String(4 * 3600) } }
  });
  enviados += res.successCount;
  // log sem dados pessoais (o repositório é público): só o começo do id e os códigos de erro
  console.log(u.id.slice(0, 5) + '…', `${tokens.length} celular(es)`, `${res.successCount} ok`, res.responses.filter((r) => !r.success).map((r) => r.error?.code).join(', '));
  if (res.successCount) await marca.set({ enviado: hoje, em: admin.firestore.FieldValue.serverTimestamp() });
  const invalidos = res.responses
    .map((r, i) => (!r.success && ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(r.error?.code) ? tokens[i] : null))
    .filter(Boolean);
  if (invalidos.length) await u.ref.update({ fcmTokens: admin.firestore.FieldValue.arrayRemove(...invalidos) });
}
console.log(`Data ${hoje} ${hm}: ${enviados} notificações enviadas.`);
