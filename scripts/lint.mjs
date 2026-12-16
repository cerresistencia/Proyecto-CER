// Reglas estáticas para TypeScript y JSX con el compilador ya instalado.
import ts from 'typescript';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
let count = 0;
async function inspectDirectory(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) { await inspectDirectory(path); continue; }
    if (!/\.tsx?$/.test(path)) continue;
    const source = ts.createSourceFile(path, await readFile(path, 'utf8'), ts.ScriptTarget.Latest, true);
    function report(node, message) {
      const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
      console.error(`${path}:${line + 1}:${character + 1} ${message}`); count++;
    }
    function visit(node) {
      if (node.kind === ts.SyntaxKind.DebuggerStatement) report(node, 'Eliminá debugger.');
      if (node.kind === ts.SyntaxKind.AnyKeyword) report(node, 'Usá un tipo explícito o unknown.');
      if (ts.isJsxAttributes(node)) {
        const names = new Set();
        for (const prop of node.properties) if (ts.isJsxAttribute(prop)) {
          const name = prop.name.getText(source);
          if (names.has(name)) report(prop, `Atributo JSX repetido: ${name}`);
          names.add(name);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}
await inspectDirectory('src');
if (count) process.exitCode = 1;
else console.log('Lint de TypeScript y JSX correcto.');
