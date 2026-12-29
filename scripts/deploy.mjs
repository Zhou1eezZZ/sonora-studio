import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { compile } from './build.mjs'
import { fixed, verifyDist, measure, site } from './release.mjs'

const git = (args, input) => execFileSync('git', args, { input, encoding: 'utf8' }).trim()
const run = (...args) => git(args)
const check = process.argv.includes('--dry-run')
const branch = 'refs/heads/gh-pages'
const main = 'refs/heads/main'
const source = run('rev-parse', 'HEAD')
if (!check) {
  for (const args of [['origin'], ['--push', 'origin']]) {
    assert.match(
      run('remote', 'get-url', ...args),
      /^(?:git@github\.com:|https:\/\/github\.com\/)Zhou1eezZZ\/sonora-studio(?:\.git)?$/i
    )
  }
  assert.equal(run('symbolic-ref', 'HEAD'), main)
  assert.equal(run('status', '--porcelain'), '', 'Commit the application sources first')
  assert.equal(run('ls-remote', 'origin', main).split(/\s+/)[0], source, 'Push main first')
}
const meta = await compile()
const { assets, bytes } = await verifyDist()
measure(meta, bytes)
if (check) {
  console.log('Checked all ' + bytes.size + ' files. No branch updated.')
} else {
  // Explicit file trees keep local songs and QA captures out of gh-pages.
  // Never check out the publishing branch or rewrite its history.
  function tree(files, folder = '', extras = []) {
    const rows = files.map(
      (file) => '100644 blob ' + run('hash-object', '-w', '--', 'dist/' + folder + file) + '\t' + file
    )
    return git(['mktree'], [...rows, ...extras].join('\n') + '\n')
  }
  const assetTree = tree(assets, 'assets/')
  const root = tree(fixed, '', ['040000 tree ' + assetTree + '\tassets'])
  const previous = run('ls-remote', 'origin', branch).split(/\s+/)[0]
  if (previous) run('fetch', '--quiet', '--no-tags', 'origin', branch)
  if (previous && run('rev-parse', previous + '^{tree}') === root) {
    console.log('Branch already has the verified bundle')
  } else {
    const commit = run(
      'commit-tree',
      root,
      ...(previous ? ['-p', previous] : []),
      '-m',
      'Publish Sonora from ' + source.slice(0, 12)
    )
    run('push', 'origin', commit + ':' + branch)
    console.log('Published ' + commit + ' to gh-pages. Verify ' + site + ' after Pages has deployed it.')
  }
}
