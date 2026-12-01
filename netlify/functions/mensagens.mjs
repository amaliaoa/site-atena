// Mensagens do formulário "Fale conosco" da Atena Learning.
//
//  POST   /api/mensagens          -> o site público envia a mensagem
//  GET    /api/mensagens          -> SOMENTE equipe logada: lista as mensagens
//  PATCH  /api/mensagens?id=...   -> SOMENTE equipe logada: marca como respondida (ou desmarca)
//  DELETE /api/mensagens?id=...   -> SOMENTE equipe logada: apaga a mensagem
//
// Usa o mesmo login (Netlify Identity) e a mesma variável opcional ADMIN_EMAILS dos agendamentos.

import { getStore, connectLambda } from "@netlify/blobs";

const STORE = "mensagens";

function json(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    body: JSON.stringify(body),
  };
}

function usuarioAutorizado(context) {
  const user = context && context.clientContext && context.clientContext.user;
  if (!user || !user.email) return null;
  const lista = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (lista.length && !lista.includes(String(user.email).toLowerCase())) return null;
  return user;
}

function limpar(valor, max) {
  return String(valor == null ? "" : valor).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ").trim().slice(0, max);
}

export const handler = async (event, context) => {
  connectLambda(event);
  const store = getStore({ name: STORE, consistency: "strong" });
  const metodo = event.httpMethod;

  if (metodo === "POST") {
    let dados;
    try {
      dados = JSON.parse(event.body || "{}");
    } catch {
      return json(400, { error: "Dados inválidos." });
    }
    if (dados.site) return json(200, { ok: true }); // anti-spam

    const nome = limpar(dados.nome, 120);
    const email = limpar(dados.email, 200).toLowerCase();
    const whatsapp = limpar(dados.whatsapp, 25);
    const objetivo = limpar(dados.objetivo, 120);
    const mensagem = limpar(dados.mensagem, 3000);
    const digitos = whatsapp.replace(/\D/g, "");

    if (nome.length < 2) return json(400, { error: "Informe seu nome completo." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: "Informe um e-mail válido." });
    if (whatsapp && (digitos.length < 10 || digitos.length > 13))
      return json(400, { error: "Confira o WhatsApp (com DDD) ou deixe em branco." });
    if (mensagem.length < 3) return json(400, { error: "Escreva sua mensagem." });

    const agora = new Date();
    const id = agora.toISOString().replace(/[:.]/g, "-") + "_" + Math.random().toString(36).slice(2, 8);
    try {
      await store.setJSON(id, {
        id, nome, email, whatsapp, whatsappDigitos: digitos, objetivo, mensagem,
        criadoEm: agora.toISOString(), respondida: false,
      });
    } catch (err) {
      console.error("Erro ao salvar mensagem", err);
      return json(500, { error: "Não foi possível enviar sua mensagem agora. Tente novamente em instantes." });
    }
    return json(201, { ok: true });
  }

  const user = usuarioAutorizado(context);
  if (!user) return json(401, { error: "Acesso restrito à equipe da Atena. Faça login." });

  if (metodo === "GET") {
    const { blobs } = await store.list();
    const itens = (
      await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" }).catch(() => null)))
    ).filter(Boolean);
    itens.sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : -1));
    return json(200, { mensagens: itens });
  }

  const id = limpar(event.queryStringParameters && event.queryStringParameters.id, 100);
  if (!id) return json(400, { error: "Informe o id." });

  if (metodo === "PATCH") {
    const atual = await store.get(id, { type: "json" });
    if (!atual) return json(404, { error: "Mensagem não encontrada." });
    let corpo = {};
    try { corpo = JSON.parse(event.body || "{}"); } catch {}
    atual.respondida = Boolean(corpo.respondida);
    atual.respondidaPor = atual.respondida ? user.email : null;
    atual.respondidaEm = atual.respondida ? new Date().toISOString() : null;
    await store.setJSON(id, atual);
    return json(200, { ok: true, mensagem: atual });
  }

  if (metodo === "DELETE") {
    await store.delete(id);
    return json(200, { ok: true });
  }

  return json(405, { error: "Método não permitido." });
};
