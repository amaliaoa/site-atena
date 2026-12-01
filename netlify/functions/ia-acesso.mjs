// Confere a senha da IA da Atena no servidor, para que ela não fique visível no código do site.
//
// Configure na Netlify (Site configuration > Environment variables):
//   IA_SENHA = a senha que os alunos vão digitar (maiúsculas/minúsculas não importam)
//   IA_URL   = (opcional) endereço da IA. Padrão: https://atenalearningchatbot.netlify.app

import { timingSafeEqual, createHash } from "node:crypto";

const URL_PADRAO = "https://atenalearningchatbot.netlify.app";

function json(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    body: JSON.stringify(body),
  };
}

// Compara as senhas sem revelar, pelo tempo de resposta, quantas letras estavam certas.
function iguais(a, b) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export const handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Método não permitido." });

  const certa = (process.env.IA_SENHA || "").trim();
  if (!certa) return json(503, { error: "Acesso à IA ainda não configurado. Fale com a equipe Atena." });

  let senha = "";
  try {
    senha = String(JSON.parse(event.body || "{}").senha || "").trim().slice(0, 200);
  } catch {}

  if (senha && iguais(senha.toUpperCase(), certa.toUpperCase())) {
    return json(200, { url: process.env.IA_URL || URL_PADRAO });
  }

  // Pequena espera para dificultar quem tenta adivinhar a senha muitas vezes seguidas.
  await new Promise((r) => setTimeout(r, 800));
  return json(401, { error: "Senha incorreta. Tente novamente." });
};
