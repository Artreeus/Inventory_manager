import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

type ParsedField = {
  name: string;
  type: string;
  isList: boolean;
  isOptional: boolean;
  isPk: boolean;
  isUnique: boolean;
  relationTarget?: string;
  fkFields?: string[];
};

type ParsedModel = {
  name: string;
  tableName: string;
  fields: ParsedField[];
};

function parseSchema(schemaText: string) {
  const enums = new Set<string>();
  const enumRegex = /enum\s+(\w+)\s*\{[\s\S]*?\}/g;
  for (const match of schemaText.matchAll(enumRegex)) {
    enums.add(match[1]);
  }

  const models: ParsedModel[] = [];
  const modelRegex = /model\s+(\w+)\s*\{([\s\S]*?)\n\}/g;
  for (const match of schemaText.matchAll(modelRegex)) {
    const name = match[1];
    const body = match[2];
    const tableMatch = body.match(/@@map\("([^"]+)"\)/);
    const tableName = tableMatch ? tableMatch[1] : name.toLowerCase();
    const fields: ParsedField[] = [];

    for (const rawLine of body.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("//") || line.startsWith("@@")) continue;
      const parts = line.split(/\s+/);
      if (parts.length < 2) continue;
      const fieldName = parts[0];
      const rawType = parts[1];
      const isList = rawType.endsWith("[]");
      const isOptional = rawType.endsWith("?");
      const cleanType = rawType.replace(/[[\]?]/g, "");
      const isPk = line.includes("@id");
      const isUnique = line.includes("@unique");
      const relMatch = line.match(/@relation\(([^)]*)\)/);
      const fkMatch = relMatch?.[1].match(/fields:\s*\[([^\]]+)\]/);
      const fkFields = fkMatch ? fkMatch[1].split(",").map((s) => s.trim()) : undefined;

      fields.push({
        name: fieldName,
        type: cleanType,
        isList,
        isOptional,
        isPk,
        isUnique,
        relationTarget: relMatch ? cleanType : undefined,
        fkFields,
      });
    }
    models.push({ name, tableName, fields });
  }

  const modelNames = new Set(models.map((m) => m.name));
  const fkSetByModel = new Map<string, Set<string>>();
  for (const m of models) {
    const set = new Set<string>();
    for (const f of m.fields) {
      if (f.fkFields) {
        for (const fk of f.fkFields) set.add(fk);
      }
    }
    fkSetByModel.set(m.name, set);
  }

  const lines: string[] = ["erDiagram"];
  const modelSummaries: { name: string; tableName: string; fieldCount: number; relations: string[] }[] = [];
  const emittedEdges = new Set<string>();

  for (const m of models) {
    const fkSet = fkSetByModel.get(m.name) ?? new Set<string>();
    const scalarFields = m.fields.filter((f) => !modelNames.has(f.type));
    const displayFields = scalarFields.filter((f) => f.isPk || fkSet.has(f.name) || f.isUnique).slice(0, 10);
    const chosen = displayFields.length ? displayFields : scalarFields.slice(0, 5);

    lines.push(`  ${m.name} {`);
    for (const f of chosen) {
      const marker = f.isPk ? " PK" : fkSet.has(f.name) ? " FK" : f.isUnique ? " UK" : "";
      const typeName = enums.has(f.type) ? "Enum" : f.type;
      lines.push(`    ${typeName} ${f.name}${marker}`);
    }
    lines.push("  }");

    const relNames: string[] = [];
    for (const f of m.fields) {
      if (!modelNames.has(f.type) || f.isList) continue;
      relNames.push(f.type);
      const edgeKey = `${f.type}->${m.name}:${f.name}`;
      if (emittedEdges.has(edgeKey)) continue;
      emittedEdges.add(edgeKey);
      const card = f.isUnique ? "||--o|" : "||--o{";
      lines.push(`  ${f.type} ${card} ${m.name} : "${f.name}"`);
    }

    modelSummaries.push({
      name: m.name,
      tableName: m.tableName,
      fieldCount: scalarFields.length,
      relations: [...new Set(relNames)],
    });
  }

  return {
    mermaid: lines.join("\n"),
    models: modelSummaries,
  };
}

const root = process.cwd();
const schemaPath = path.join(root, "prisma", "schema.prisma");
const schema = readFileSync(schemaPath, "utf8");
const parsed = parseSchema(schema);

mkdirSync(path.join(root, "docs", "database"), { recursive: true });
writeFileSync(path.join(root, "docs", "database", "erd.mmd"), `${parsed.mermaid}\n`, "utf8");

const tsOut = `// Auto-generated from prisma/schema.prisma by scripts/generate-erd.ts
// Do not edit manually; run \`npm run erd:generate\` after schema changes.

export const GENERATED_ERD_MERMAID = ${JSON.stringify(parsed.mermaid)};

export const GENERATED_SCHEMA_MODELS: {
  name: string;
  tableName: string;
  fieldCount: number;
  relations: string[];
}[] = ${JSON.stringify(parsed.models, null, 2)};
`;

writeFileSync(path.join(root, "src", "lib", "generated-erd.ts"), tsOut, "utf8");
process.stdout.write(`Generated ERD for ${parsed.models.length} Prisma models.\n`);
