const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

// Un worklet tourne sur le thread d'animation : y appeler une fonction JavaScript ordinaire fait planter l'app
// (« Tried to synchronously call a Remote Function »). Ni le typecheck ni le lint ne le voient.
const SRC = path.join(__dirname, '../src')
const files = fs.readdirSync(SRC, { recursive: true }).filter((file) => /\.tsx?$/.test(file))
const sources = files.map((file) => ts.createSourceFile(file, fs.readFileSync(path.join(SRC, file), 'utf8'), ts.ScriptTarget.Latest, true))
const HOOKS = /^use(AnimatedStyle|AnimatedProps|AnimatedScrollHandler|DerivedValue|AnimatedReaction|FrameCallback)$/

const isFunction = (node) => ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node)
const declaresWorklet = (node) => {
  const first = node.body && ts.isBlock(node.body) && node.body.statements[0]
  return Boolean(first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === 'worklet')
}
const walk = (node, visit) => {
  visit(node)
  ts.forEachChild(node, (child) => walk(child, visit))
}

/** Fonctions de l'app qui ne sont pas des worklets : appelables du thread JavaScript seulement. */
const jsOnly = new Set()
const worklets = []
for (const source of sources) {
  walk(source, (node) => {
    if (ts.isFunctionDeclaration(node) && node.name && !declaresWorklet(node)) jsOnly.add(node.name.text)
    if (ts.isVariableDeclaration(node) && node.initializer && isFunction(node.initializer) && !declaresWorklet(node.initializer)) {
      jsOnly.add(node.name.getText())
    }
    const hooked = ts.isCallExpression(node.parent ?? node) && HOOKS.test(node.parent.expression.getText())
    if (isFunction(node) && (declaresWorklet(node) || hooked)) worklets.push({ source, node })
  })
}

test('a worklet only calls functions that run on the animation thread', () => {
  const faults = []
  for (const { source, node } of worklets) {
    walk(node.body, (child) => {
      if (!ts.isCallExpression(child) || !ts.isIdentifier(child.expression)) return
      const name = child.expression.text
      if (!jsOnly.has(name)) return
      faults.push(`${source.fileName}:${source.getLineAndCharacterOfPosition(child.getStart()).line + 1} ${name}()`)
    })
  }
  assert.ok(worklets.length > 20, 'worklets found')
  assert.deepEqual(faults, [])
})
