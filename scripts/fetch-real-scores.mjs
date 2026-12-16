import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

import { catalog, osmdScores } from "../lib/library.mjs";

const fixtures = catalog.filter(entry => entry.file);
// Extra voice and piano sample for parser tests only.
fixtures.push({
  file: "Beethoven_AnDieFerneGeliebte.xml",
  url: osmdScores + "Beethoven_AnDieFerneGeliebte.xml",
  sha: "2170d7082203988f148cb5f009489285aa29e82c496cc985a2e67b6eb39aff9b",
});
await mkdir("tests/fixtures/real", { recursive: true });
const manifest = [];
for (const {file: name, url, sha} of fixtures) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`No se pudo descargar ${name}: ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  const sha256 = createHash("sha256").update(data).digest("hex");
  if (sha256 !== sha) throw new Error(`La edición descargada no coincide con la verificada: ${name}`);
  await writeFile(`tests/fixtures/real/${name}`, data);
  manifest.push({ name, url, sha256 });
}
await writeFile("tests/fixtures/real/manifest.json", JSON.stringify(manifest, null, 2));
console.log(`Descargadas y verificadas ${manifest.length} partituras de prueba.`);

