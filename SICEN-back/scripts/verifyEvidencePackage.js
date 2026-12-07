import path from "node:path";
import { verifyEvidencePackageZip } from "../src/utils/evidencePackageVerify.js";

async function main() {
  const zipPath = process.argv[2];
  if (!zipPath) {
    console.error(
      "Uso: npm run verify:evidence-package -- /ruta/al/paquete.zip"
    );
    process.exitCode = 1;
    return;
  }
  const absolute = path.resolve(zipPath);
  const result = await verifyEvidencePackageZip(absolute);
  if (result.ok) {
    console.log(
      `Paquete íntegro. Archivos verificados: ${result.filesChecked}. Caso: ${result.manifest?.caseType} ${result.manifest?.caseId}.`
    );
    process.exitCode = 0;
    return;
  }
  console.error("Paquete no íntegro.");
  for (const issue of result.issues) {
    console.error(`- ${issue.code}${issue.path ? ` (${issue.path})` : ""}`);
  }
  process.exitCode = 1;
}

main().catch((error) => {
  console.error("verifyEvidencePackage: " + (error?.message || error));
  process.exitCode = 1;
});
