import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { scanWorkspace } from '../lib/scan.js'

async function fixture(files) {
  const root = await mkdtemp(path.join(tmpdir(), 'atlas-boundary-'))
  for (const [rel, content] of Object.entries(files)) {
    const target = path.join(root, rel)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, content, 'utf8')
  }
  return root
}

test('scan 边界：maxFiles 截断并标记 truncated', async () => {
  const root = await fixture({ 'a.js': 'const a = 1\n', 'b.js': 'const b = 2\n' })
  try {
    const { files, stats } = await scanWorkspace(root, { maxFiles: 1 })
    assert.equal(files.length, 1)
    assert.equal(stats.truncated, true)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('scan 边界：maxFileBytes 跳过超大文件', async () => {
  const root = await fixture({ 'big.js': 'x'.repeat(64) })
  try {
    const { files, stats } = await scanWorkspace(root, { maxFileBytes: 8 })
    assert.deepEqual(files, [])
    assert.ok(stats.skippedLarge >= 1)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('scan 边界：maxTotalBytes 停止继续吃预算', async () => {
  const root = await fixture({ 'a.js': 'x'.repeat(12), 'b.js': 'y'.repeat(12) })
  try {
    const { files, stats } = await scanWorkspace(root, { maxTotalBytes: 16 })
    assert.ok(files.length <= 1)
    assert.ok(stats.skippedBytesBudget >= 1)
  } finally { await rm(root, { recursive: true, force: true }) }
})
