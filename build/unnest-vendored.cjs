// Lesson 31: the LangGraph SDK ships a few of its own dependencies in a node_modules
// folder inside dist. electron-builder always leaves nested folders with that name out,
// so the installed app crashed on start with "Cannot find module". Before packing, we
// move them to dist/vendor and point the SDK's imports there. Running it twice is harmless.
const fs = require('node:fs')
const path = require('node:path')

function sdkDist() {
  const from = fs.realpathSync(path.join(__dirname, '../node_modules/deepagents'))
  return path.dirname(require.resolve('@langchain/langgraph-sdk', { paths: [from] }))
}

// .../node_modules/.pnpm/p-retry@7.1.1/node_modules/p-retry
//   becomes .../vendor/pnpm/p-retry@7.1.1/deps/p-retry
// The depth stays the same, so relative imports between these modules keep working.
const renamed = (text) =>
  text
    .replace(/node_modules\/\.pnpm\//g, 'vendor/pnpm/')
    .replace(/([\w.+-]+@\d[\w.+-]*)\/node_modules\//g, '$1/deps/')

module.exports = function unnestVendored() {
  const dist = sdkDist()
  const nested = path.join(dist, 'node_modules/.pnpm')
  if (!fs.existsSync(nested)) return
  for (const pkg of fs.readdirSync(nested)) {
    fs.cpSync(path.join(nested, pkg, 'node_modules'), path.join(dist, 'vendor/pnpm', pkg, 'deps'), {
      recursive: true
    })
  }
  for (const file of fs.readdirSync(dist, { recursive: true })) {
    if (!/\.c?js$/.test(file) || file.startsWith('node_modules')) continue
    const full = path.join(dist, file)
    const before = fs.readFileSync(full, 'utf8')
    const after = renamed(before)
    if (after === before) continue
    // A new file, not an edit in place: pnpm may share this one with its store.
    fs.unlinkSync(full)
    fs.writeFileSync(full, after)
  }
  fs.rmSync(path.join(dist, 'node_modules'), { recursive: true })
  console.log('  • moved the LangGraph SDK’s vendored modules to dist/vendor')
}
