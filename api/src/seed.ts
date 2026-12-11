// Cria (ou atualiza a senha de) usuários prontos para uso.
// Uso: SEED_PASSWORD=... node dist/seed.js "Nome:email" "Nome:email"
import bcrypt from "bcryptjs";
import { prisma } from "./db.js";

const password = process.env.SEED_PASSWORD;
if (!password || password.length < 6) throw new Error("Defina SEED_PASSWORD (mín. 6 caracteres)");

const entries = process.argv.slice(2).map((a) => {
  const [name, email] = a.split(":");
  if (!name || !email) throw new Error(`Formato inválido: "${a}" (use "Nome:email")`);
  return { name: name.trim(), email: email.trim().toLowerCase() };
});
if (entries.length === 0) throw new Error('Informe ao menos um usuário: "Nome:email"');

const passwordHash = await bcrypt.hash(password, 10);
for (const { name, email } of entries) {
  const user = await prisma.user.upsert({
    where: { email },
    create: { name, email, passwordHash },
    update: { passwordHash },
  });
  console.log(`ok: ${user.email}`);
}
await prisma.$disconnect();
