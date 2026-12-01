// Função do servidor (Netlify Functions) para os agendamentos da Atena Learning.
//
//  POST   /api/agendamentos          -> o site público envia nome, e-mail, WhatsApp e tipo de aula
//  GET    /api/agendamentos          -> SOMENTE equipe logada: lista todos os agendamentos
//  PATCH  /api/agendamentos?id=...   -> SOMENTE equipe logada: marca como "contatado" (ou desmarca)
//  DELETE /api/agendamentos?id=...   -> SOMENTE equipe logada: apaga um agendamento
//
// Os dados ficam guardados no Netlify Blobs (armazenamento do próprio Netlify, sem custo extra
// e sem precisar de banco de dados). O login da equipe usa o Netlify Identity.
//
// Opcional: na Netlify, em Site configuration > Environment variables, crie a variável
// ADMIN_EMAILS com os e-mails da equipe separados por vírgula
// (ex.: atenalearning.contato@gmail.com,arthur@exemplo.com). Se ela existir, só esses
// e-mails conseguem ver os dados, mesmo que outra pessoa consiga criar uma conta.

import { getStore, connectLambda } from "@netlify/blobs";

const STORE = "agendamentos";
const TIPOS = { primeira: "Primeira aula gratuita", reposicao: "Aula ou reposição" };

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
  return String(valor == null ? "" : valor).replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max);
}

export const handler = async (event, context) => {
  connectLambda(event);
  const store = getStore({ name: STORE, consistency: "strong" });
  const metodo = event.httpMethod;

  // ---------- Site público: novo agendamento ----------
  if (metodo === "POST") {
    let dados;
    try {
      dados = JSON.parse(event.body || "{}");
    } catch {
      return json(400, { error: "Dados inválidos." });
    }

    // Campo anti-spam invisível: se veio preenchido, finge que deu certo e não guarda nada.
    if (dados.site) return json(200, { ok: true });

    const tipo = limpar(dados.tipo, 20);
    const nome = limpar(dados.nome, 120);
    const email = limpar(dados.email, 200).toLowerCase();
    const whatsapp = limpar(dados.whatsapp, 25);
    const digitos = whatsapp.replace(/\D/g, "");

    if (!TIPOS[tipo]) return json(400, { error: "Escolha o que você quer agendar." });
    if (nome.length < 2) return json(400, { error: "Informe seu nome completo." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: "Informe um e-mail válido." });
    if (digitos.length < 10 || digitos.length > 13)
      return json(400, { error: "Informe um número de WhatsApp válido, com DDD." });

    const agora = new Date();
    // Chave começa com a data, assim a lista já sai em ordem cronológica.
    const id = agora.toISOString().replace(/[:.]/g, "-") + "_" + Math.random().toString(36).slice(2, 8);
    const registro = {
      id,
      tipo,
      tipoLabel: TIPOS[tipo],
      nome,
      email,
      whatsapp,
      whatsappDigitos: digitos,
      criadoEm: agora.toISOString(),
      contatado: false,
    };

    try {
      await store.setJSON(id, registro);
    } catch (err) {
      console.error("Erro ao salvar agendamento", err);
      return json(500, { error: "Não foi possível enviar seus dados agora. Tente novamente em instantes." });
    }
    return json(201, { ok: true });
  }

  // ---------- Daqui para baixo: somente equipe ----------
  const user = usuarioAutorizado(context);
  if (!user) return json(401, { error: "Acesso restrito à equipe da Atena. Faça login." });

  if (metodo === "GET") {
    const { blobs } = await store.list();
    const itens = (
      await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" }).catch(() => null)))
    ).filter(Boolean);
    itens.sort((a, b) => (a.criadoEm < b.criadoEm ? 1 : -1));
    return json(200, { agendamentos: itens, usuario: user.email });
  }

  const id = limpar(event.queryStringParameters && event.queryStringParameters.id, 100);
  if (!id) return json(400, { error: "Informe o id." });

  if (metodo === "PATCH") {
    const atual = await store.get(id, { type: "json" });
    if (!atual) return json(404, { error: "Agendamento não encontrado." });
    let corpo = {};
    try { corpo = JSON.parse(event.body || "{}"); } catch {}
    atual.contatado = Boolean(corpo.contatado);
    atual.contatadoPor = atual.contatado ? user.email : null;
    atual.contatadoEm = atual.contatado ? new Date().toISOString() : null;
    await store.setJSON(id, atual);
    return json(200, { ok: true, agendamento: atual });
  }

  if (metodo === "DELETE") {
    await store.delete(id);
    return json(200, { ok: true });
  }

  return json(405, { error: "Método não permitido." });
};
