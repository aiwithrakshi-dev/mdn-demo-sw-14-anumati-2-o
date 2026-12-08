import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);
const [tables] = await conn.query(
  "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name NOT LIKE 'drizzle%'",
);
await conn.query("SET FOREIGN_KEY_CHECKS = 0");
for (const { t } of tables) {
  await conn.query(`TRUNCATE TABLE \`${t}\``);
}
await conn.query("SET FOREIGN_KEY_CHECKS = 1");
console.log(`Truncated ${tables.length} tables`);
await conn.end();
