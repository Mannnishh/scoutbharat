import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

const source = new URL("../src/domain/dossier.ts", import.meta.url);
const target = new URL("../public/offline/dossier-engine.js", import.meta.url);
const { outputText } = ts.transpileModule(readFileSync(source, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, newLine: ts.NewLineKind.LineFeed },
});
const output = "// Generated from src/domain/dossier.ts by npm run build:offline.\n" + outputText;
writeFileSync(target, output);
