// Bundles the pure logic (no React Native needed) with esbuild and runs it with node:test.   Usage: npm test
const path = require('path')
const { execFileSync } = require('child_process')
const esbuild = require('esbuild')
const alias = { 'react-native': path.join(__dirname, 'stubs/react-native.js'), 'expo-constants': path.join(__dirname, 'stubs/expo-constants.js') }
const outs = ['phase12', 'phase3', 'phase6', 'permissions'].map((name) => {
  const out = path.join(require('os').tmpdir(), `bol-khata-${name}.cjs`)
  esbuild.buildSync({ entryPoints: [path.join(__dirname, `${name}.test.js`)], bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'error', alias })
  return out
})
execFileSync(process.execPath, ['--test', ...outs], { stdio: 'inherit', env: { ...process.env, BK_ROOT: path.join(__dirname, '..') } })
