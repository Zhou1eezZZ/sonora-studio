import { id, parseProject, cloneProject } from './model.js'

const STORE = 'projects',
  LAST = 'sonora:last'
export function remember(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* private mode */
  }
}
export function recall(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('sonora-local', 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(Error('请先关闭其他正在使用声场的窗口'))
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => db.close()
      resolve(db)
    }
  })
}
function use(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const store = tx.objectStore(STORE)
    let result
    const done = (x) => {
      result = x
    }
    tx.oncomplete = () => resolve(result)
    tx.onabort = () => reject(tx.error || Error('本机存储不可用'))
    fn(store, done)
  })
}
export class Library {
  available = false
  pending = Promise.resolve()
  token = null
  state = 'saved'
  async init() {
    try {
      this.db = await open()
      this.available = true
      const last = recall(LAST)
      if (last) {
        const data = await this.get(last)
        if (data) return this.activate(data)
      }
    } catch (e) {
      this.error = e
    }
    return null
  }
  get(id) {
    if (!this.available) return
    return use(this.db, 'readonly', (store, done) => {
      const req = store.get(id)
      req.onsuccess = () => done(req.result)
    })
  }
  async list() {
    if (!this.available) return []
    return use(this.db, 'readonly', (store, done) => {
      const rows = []
      const req = store.openCursor()
      req.onsuccess = () => {
        const cursor = req.result
        if (!cursor) return done(rows.sort((a, b) => b.modified - a.modified))
        const { project: p, modified } = cursor.value
        rows.push({
          id: cursor.key,
          title: p.title,
          modified,
          bars: p.bars,
          bpm: p.bpm,
          count: p.tracks.length
        })
        cursor.continue()
      }
    })
  }
  activate(entry) {
    const project = parseProject(entry.project)
    this.token = entry.token
    this.state = 'saved'
    remember(LAST, project.id)
    return project
  }
  reset() {
    this.token = null
  }
  // Read + compare + write run in one transaction. A second tab cannot
  // overwrite an edit silently or resurrect a deleted project.
  save(project) {
    if (!this.available) return Promise.reject(Error('本机无法保存，请导出 JSON 备份'))
    const copy = cloneProject(project)
    const task = this.pending.then(async () => {
      const next = id()
      const saved = await use(this.db, 'readwrite', (store, done) => {
        const req = store.get(copy.id)
        req.onsuccess = () => {
          if ((req.result?.token ?? null) !== this.token) return done(false)
          store.put({ id: copy.id, token: next, modified: Date.now(), project: copy })
          done(true)
        }
      })
      if (!saved) throw Error('另一窗口已修改工程，请另存副本')
      this.token = next
      remember(LAST, copy.id)
    })
    this.pending = task.catch(() => {})
    return task
  }
  remove(key) {
    if (!this.available) return
    return use(this.db, 'readwrite', (store) => store.delete(key))
  }
}
