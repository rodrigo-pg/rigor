import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import ts from "typescript";

const root = resolve(import.meta.dir, "../apps/api/src");
let failures = 0;
const parts = (file: string) => relative(root, file).split(sep);
function validate(
  file: string,
  path: string,
  node: ts.StringLiteralLike,
  tree: ts.SourceFile,
) {
  if (!path.startsWith(".")) return;
  const [scope, module, ...detail] = parts(resolve(dirname(file), path));
  const [origin, from] = parts(file);
  if (scope !== "modules" || !module || (origin === scope && from === module))
    return;
  if (
    !detail.length ||
    (detail.length === 1 && /^index(\.(ts|js))?$/.test(detail[0] ?? ""))
  )
    return;
  failures++;
  console.error(
    `${relative(process.cwd(), file)}:${tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1}: importe apenas o index público de ${module} (${path}).`,
  );
}
function walk(dir: string) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(file);
      continue;
    }
    if (!entry.name.endsWith(".ts")) continue;
    const tree = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(node: ts.Node) {
      const source =
        ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
          ? node.moduleSpecifier
          : ts.isCallExpression(node) &&
              (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
                (ts.isIdentifier(node.expression) &&
                  node.expression.text === "require"))
            ? node.arguments[0]
            : ts.isExternalModuleReference(node)
              ? node.expression
              : ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)
                ? node.argument.literal
                : undefined;
      if (source && ts.isStringLiteralLike(source))
        validate(file, source.text, source, tree);
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
}
walk(root);
if (failures) process.exitCode = 1;
