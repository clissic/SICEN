import mongoose from "mongoose";
import { resolveMongoUri } from "../src/utils/db-connection.js";
import { verifyCustodyChain } from "../src/utils/custodyAudit.js";

async function main() {
  const uri = resolveMongoUri();
  await mongoose.connect(uri);
  const result = await verifyCustodyChain();
  if (result.ok) {
    console.log(
      `Cadena de custodia intacta. Entradas verificadas: ${result.total}.`
    );
    process.exitCode = 0;
  } else {
    console.error(
      `Cadena de custodia rota en la secuencia ${result.brokenAt} (${result.reason}). Verificadas: ${result.checked}/${result.total}.`
    );
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("verifyCustodyChain: " + (error?.message || error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close().catch(() => {});
  });
