<script setup>
import { computed, onMounted, ref } from 'vue'

const WIKI_BASE = 'https://oxygennotincluded.wiki.gg/zh'
const WIKI_API = `${WIKI_BASE}/api.php`
const limitOptions = [30, 50, 100, 250]

const changes = ref([])
const loading = ref(true)
const errorMessage = ref('')
const activeFilter = ref('all')
const selectedLimit = ref(100)
const diffDialog = ref({
  open: false,
  loading: false,
  error: '',
  title: '',
  fromRev: null,
  toRev: null,
  html: ''
})

const wikiHome = `${WIKI_BASE}/`

const filters = [
  { key: 'all', label: '全部' },
  { key: 'content', label: '词条' },
  { key: 'new', label: '新页面' },
  { key: 'human', label: '人工' },
  { key: 'bot', label: '机器人' }
]

const filteredChanges = computed(() => {
  return changes.value.filter(change => {
    if (activeFilter.value === 'content') return change.ns === 0
    if (activeFilter.value === 'new') return change.type === 'new'
    if (activeFilter.value === 'human') return !isBotChange(change)
    if (activeFilter.value === 'bot') return isBotChange(change)
    return true
  })
})

const summary = computed(() => {
  const total = changes.value.length
  const content = changes.value.filter(change => change.ns === 0).length
  const human = changes.value.filter(change => !isBotChange(change)).length
  const newPages = changes.value.filter(change => change.type === 'new').length

  return { total, content, human, newPages }
})

const namespaceStats = computed(() => {
  const counts = new Map()

  for (const change of changes.value) {
    const label = namespaceLabel(change.ns)
    counts.set(label, (counts.get(label) || 0) + 1)
  }

  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
})

const activeUsers = computed(() => {
  const counts = new Map()

  for (const change of changes.value) {
    if (!change.user) continue
    counts.set(change.user, (counts.get(change.user) || 0) + 1)
  }

  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
})

function pageUrl(title) {
  return `${WIKI_BASE}/${encodeURIComponent(title.replaceAll(' ', '_'))}`
}

function diffUrl(change) {
  if (!change.revid) return pageUrl(change.title)
  const params = new URLSearchParams({
    diff: String(change.revid),
    oldid: String(change.old_revid || 'prev')
  })
  return `${WIKI_BASE}/index.php?title=${encodeURIComponent(change.title)}&${params}`
}

async function openDiff(change) {
  diffDialog.value = {
    open: true,
    loading: true,
    error: '',
    title: change.title,
    fromRev: change.old_revid || null,
    toRev: change.revid || null,
    html: ''
  }

  if (!change.old_revid || !change.revid) {
    diffDialog.value.loading = false
    diffDialog.value.error = '这条记录没有足够的版本信息，无法在站内展示差异。'
    return
  }

  try {
    const params = new URLSearchParams({
      action: 'compare',
      fromrev: String(change.old_revid),
      torev: String(change.revid),
      format: 'json',
      origin: '*'
    })
    const res = await fetch(`${WIKI_API}?${params}`)
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)

    const data = await res.json()
    const html = data?.compare?.['*'] || ''
    if (!html) throw new Error('empty_diff')

    diffDialog.value.html = `<table class="wiki-diff-table">${html}</table>`
  } catch (err) {
    console.error('获取 Wiki 差异失败:', err)
    diffDialog.value.error = '差异加载失败，可以打开 Wiki 原页面查看。'
  } finally {
    diffDialog.value.loading = false
  }
}

function closeDiff() {
  diffDialog.value.open = false
}

function formatDate(value) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value))
}

function formatSize(oldSize, newSize) {
  if (typeof oldSize !== 'number' || typeof newSize !== 'number') return null
  const diff = newSize - oldSize
  if (diff === 0) return '0'
  return diff > 0 ? `+${diff}` : String(diff)
}

function sizeClass(oldSize, newSize) {
  const diff = typeof oldSize === 'number' && typeof newSize === 'number'
    ? newSize - oldSize
    : 0

  if (diff > 0) return 'is-positive'
  if (diff < 0) return 'is-negative'
  return ''
}

function namespaceLabel(ns) {
  if (ns === 0) return '词条'
  if (ns === 6) return '文件'
  if (ns === 10) return '模板'
  if (ns === 14) return '分类'
  if (ns === 4) return '项目'
  if (ns === 828) return '模块'
  return `NS ${ns}`
}

function changeTypeLabel(type) {
  if (type === 'new') return '新页面'
  if (type === 'log') return '日志'
  return '编辑'
}

function isBotChange(change) {
  return Boolean(change.bot) || /bot$/i.test(change.user || '') || change.user === 'ONIzhBot'
}

async function loadChanges() {
  loading.value = true
  errorMessage.value = ''

  const params = new URLSearchParams({
    action: 'query',
    list: 'recentchanges',
    rcprop: 'title|timestamp|user|comment|ids|sizes|flags',
    rclimit: String(selectedLimit.value),
    format: 'json',
    origin: '*'
  })

  const res = await fetch(`${WIKI_API}?${params}`)
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)

  const data = await res.json()
  changes.value = data?.query?.recentchanges || []
}

async function updateLimit(limit) {
  if (selectedLimit.value === limit) return
  selectedLimit.value = limit

  try {
    await loadChanges()
    if (!changes.value.length) {
      errorMessage.value = '暂时没有可显示的 Wiki 更改。'
    }
  } catch (err) {
    console.error('获取 Wiki 更改失败:', err)
    errorMessage.value = '暂时无法同步 Wiki 更改，可以先打开 Wiki 查看。'
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  try {
    await loadChanges()
    if (!changes.value.length) {
      errorMessage.value = '暂时没有可显示的 Wiki 更改。'
    }
  } catch (err) {
    console.error('获取 Wiki 更改失败:', err)
    errorMessage.value = '暂时无法同步 Wiki 更改，可以先打开 Wiki 查看。'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section class="wiki-changes">
    <div v-if="loading" class="state-box">
      正在同步 Wiki 更改...
    </div>

    <div v-else-if="errorMessage" class="state-box">
      <p>{{ errorMessage }}</p>
      <a :href="wikiHome" target="_blank" rel="noreferrer">打开缺氧 Wiki</a>
    </div>

    <template v-else>
      <div class="wiki-layout">
        <div class="wiki-main">
          <div class="wiki-summary">
            <div>
              <span class="wiki-summary__value">{{ summary.total }}</span>
              <span class="wiki-summary__label">近期更改</span>
            </div>
            <div>
              <span class="wiki-summary__value">{{ summary.content }}</span>
              <span class="wiki-summary__label">词条相关</span>
            </div>
            <div>
              <span class="wiki-summary__value">{{ summary.human }}</span>
              <span class="wiki-summary__label">人工编辑</span>
            </div>
            <div>
              <span class="wiki-summary__value">{{ summary.newPages }}</span>
              <span class="wiki-summary__label">新页面</span>
            </div>
          </div>

          <div class="wiki-toolbar">
            <div class="wiki-toolbar__group">
              <button
                v-for="filter in filters"
                :key="filter.key"
                type="button"
                :class="{ active: activeFilter === filter.key }"
                @click="activeFilter = filter.key"
              >
                {{ filter.label }}
              </button>
            </div>

            <div class="wiki-toolbar__group">
              <button
                v-for="limit in limitOptions"
                :key="limit"
                type="button"
                :class="{ active: selectedLimit === limit }"
                @click="updateLimit(limit)"
              >
                {{ limit }} 条
              </button>
            </div>
          </div>

          <div class="change-list">
            <article
              v-for="change in filteredChanges"
              :key="change.rcid"
              class="change-item"
            >
              <div class="change-item__time">{{ formatDate(change.timestamp) }}</div>

              <div class="change-item__body">
                <div class="change-item__head">
                  <a
                    class="change-item__title"
                    :href="pageUrl(change.title)"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {{ change.title }}
                  </a>
                  <span class="change-item__type">{{ changeTypeLabel(change.type) }}</span>
                  <span class="change-item__ns">{{ namespaceLabel(change.ns) }}</span>
                </div>

                <div class="change-item__meta">
                  <span>{{ change.user || '未知用户' }}</span>
                  <span
                    v-if="formatSize(change.oldlen, change.newlen)"
                    class="change-item__size"
                    :class="sizeClass(change.oldlen, change.newlen)"
                  >
                    {{ formatSize(change.oldlen, change.newlen) }} 字节
                  </span>
                  <span v-if="isBotChange(change)">机器人</span>
                  <span v-if="change.minor">小编辑</span>
                </div>

                <p v-if="change.comment" class="change-item__comment">
                  {{ change.comment }}
                </p>

                <div class="change-item__actions">
                  <a :href="pageUrl(change.title)" target="_blank" rel="noreferrer">打开页面</a>
                  <button type="button" @click="openDiff(change)">查看差异</button>
                </div>
              </div>
            </article>
          </div>
        </div>

        <aside class="wiki-side">
          <section class="side-panel">
            <h3>维护概览</h3>
            <p>最近 {{ summary.total }} 条记录里，{{ summary.content }} 条来自主词条，{{ summary.human }} 条是人工编辑。</p>
          </section>

          <section class="side-panel">
            <h3>命名空间</h3>
            <div class="side-list">
              <div v-for="item in namespaceStats" :key="item.label">
                <span>{{ item.label }}</span>
                <strong>{{ item.count }}</strong>
              </div>
            </div>
          </section>

          <section class="side-panel">
            <h3>活跃用户</h3>
            <div class="side-list">
              <div v-for="user in activeUsers" :key="user.name">
                <span>{{ user.name }}</span>
                <strong>{{ user.count }}</strong>
              </div>
            </div>
          </section>

          <section class="side-panel">
            <h3>快捷入口</h3>
            <div class="side-links">
              <a :href="wikiHome" target="_blank" rel="noreferrer">Wiki 首页</a>
              <a :href="`${WIKI_BASE}/特殊:最近更改`" target="_blank" rel="noreferrer">最近更改</a>
              <a :href="`${WIKI_BASE}/特殊:所有页面`" target="_blank" rel="noreferrer">所有页面</a>
            </div>
          </section>
        </aside>
      </div>

      <Teleport to="body">
        <div
          v-if="diffDialog.open"
          class="diff-backdrop"
          @click.self="closeDiff"
        >
          <section class="diff-dialog" role="dialog" aria-modal="true">
            <header class="diff-dialog__header">
              <div>
                <h2>{{ diffDialog.title }}</h2>
                <p v-if="diffDialog.fromRev && diffDialog.toRev">
                  {{ diffDialog.fromRev }} -> {{ diffDialog.toRev }}
                </p>
              </div>
              <div class="diff-dialog__tools">
                <a
                  v-if="diffDialog.fromRev && diffDialog.toRev"
                  :href="diffUrl({ title: diffDialog.title, old_revid: diffDialog.fromRev, revid: diffDialog.toRev })"
                  target="_blank"
                  rel="noreferrer"
                >
                  在 Wiki 打开
                </a>
                <button type="button" aria-label="关闭" @click="closeDiff">×</button>
              </div>
            </header>

            <div class="diff-dialog__body">
              <div v-if="diffDialog.loading" class="diff-state">
                正在加载差异...
              </div>

              <div v-else-if="diffDialog.error" class="diff-state">
                <p>{{ diffDialog.error }}</p>
                <a
                  :href="diffUrl({ title: diffDialog.title, old_revid: diffDialog.fromRev, revid: diffDialog.toRev })"
                  target="_blank"
                  rel="noreferrer"
                >
                  打开 Wiki 差异页
                </a>
              </div>

              <div
                v-else
                class="diff-content"
              >
                <div class="diff-filebar">
                  <div>
                    <strong>{{ diffDialog.title }}</strong>
                    <span>Split diff</span>
                  </div>
                  <div class="diff-legend">
                    <span><i class="legend-dot deleted"></i>删除</span>
                    <span><i class="legend-dot added"></i>新增</span>
                    <span><i class="legend-dot changed"></i>修改</span>
                  </div>
                </div>

                <div class="diff-scroll" v-html="diffDialog.html" />
              </div>
            </div>
          </section>
        </div>
      </Teleport>
    </template>
  </section>
</template>

<style scoped>
.wiki-changes {
  margin: 1.5rem 0;
  width: min(1080px, calc(100vw - var(--vp-sidebar-width, 272px) - 160px));
  max-width: calc(100vw - 48px);
}

.wiki-layout {
  display: grid;
  grid-template-columns: minmax(560px, 1fr) 280px;
  gap: 22px;
  align-items: start;
}

.wiki-main {
  min-width: 0;
}

.state-box {
  text-align: center;
  padding: 2rem;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.state-box p {
  margin: 0 0 0.75rem;
}

.state-box a {
  color: var(--vp-c-brand-1);
  font-weight: 600;
  text-decoration: none;
}

.wiki-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}

.wiki-summary > div {
  padding: 14px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.wiki-summary__value {
  display: block;
  color: var(--vp-c-text-1);
  font-size: 1.45rem;
  font-weight: 800;
  line-height: 1;
}

.wiki-summary__label {
  display: block;
  margin-top: 7px;
  color: var(--vp-c-text-2);
  font-size: 0.8rem;
}

.wiki-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  margin: 0 0 14px;
}

.wiki-toolbar__group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.wiki-toolbar button {
  padding: 6px 11px;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  cursor: pointer;
}

.wiki-toolbar button.active {
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.change-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.change-item {
  display: grid;
  grid-template-columns: 82px minmax(0, 1fr);
  gap: 14px;
  padding: 15px 16px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.change-item__time {
  color: var(--vp-c-text-2);
  font-size: 0.82rem;
  line-height: 1.4;
  padding-top: 3px;
}

.change-item__body {
  min-width: 0;
}

.change-item__head {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.change-item__title {
  color: var(--vp-c-text-1);
  font-weight: 750;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-decoration: none;
}

.change-item__title:hover {
  color: var(--vp-c-brand-1);
}

.change-item__type,
.change-item__ns {
  flex: none;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 650;
}

.change-item__type {
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
}

.change-item__ns {
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-mute);
  border: 1px solid var(--vp-c-divider);
}

.change-item__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 7px;
  color: var(--vp-c-text-2);
  font-size: 0.8rem;
}

.change-item__size.is-positive {
  color: #52c41a;
}

.change-item__size.is-negative {
  color: #ff7875;
}

.change-item__comment {
  margin: 8px 0 0;
  color: var(--vp-c-text-2);
  font-size: 0.86rem;
  line-height: 1.5;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.change-item__actions {
  display: flex;
  gap: 12px;
  margin-top: 10px;
  font-size: 0.82rem;
}

.change-item__actions a,
.change-item__actions button {
  color: var(--vp-c-brand-1);
  padding: 0;
  background: transparent;
  border: 0;
  text-decoration: none;
  font-weight: 600;
  font: inherit;
  cursor: pointer;
}

.diff-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(0, 0, 0, 0.58);
}

.diff-dialog {
  width: min(1120px, calc(100vw - 48px));
  max-height: min(820px, calc(100vh - 48px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.45);
}

.diff-dialog__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding: 17px 20px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.diff-dialog__header h2 {
  margin: 0;
  font-size: 1.05rem;
}

.diff-dialog__header p {
  margin: 5px 0 0;
  color: var(--vp-c-text-2);
  font-size: 0.8rem;
}

.diff-dialog__tools {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
}

.diff-dialog__tools a {
  color: var(--vp-c-brand-1);
  font-size: 0.82rem;
  font-weight: 700;
  text-decoration: none;
}

.diff-dialog__tools button {
  width: 32px;
  height: 32px;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  cursor: pointer;
  font-size: 1.3rem;
  line-height: 1;
}

.diff-dialog__body {
  overflow: auto;
  padding: 0;
}

.diff-state {
  padding: 2rem;
  text-align: center;
  color: var(--vp-c-text-2);
}

.diff-state p {
  margin: 0 0 0.75rem;
}

.diff-state a {
  color: var(--vp-c-brand-1);
  font-weight: 600;
  text-decoration: none;
}

.diff-content {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.diff-filebar {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  padding: 10px 14px;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
  border-bottom: 1px solid var(--vp-c-divider);
  font-size: 0.82rem;
}

.diff-filebar strong {
  color: var(--vp-c-text-1);
}

.diff-filebar strong + span {
  margin-left: 8px;
}

.diff-legend {
  display: flex;
  gap: 12px;
}

.diff-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
}

.legend-dot.deleted {
  background: rgba(255, 120, 117, 0.65);
}

.legend-dot.added {
  background: rgba(82, 196, 26, 0.65);
}

.legend-dot.changed {
  background: rgba(250, 219, 20, 0.75);
}

.diff-scroll {
  overflow: auto;
  padding: 0;
  background: #0d1117;
}

:deep(.wiki-diff-table) {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 0.82rem;
  background: #0d1117;
}

:deep(.wiki-diff-table td) {
  padding: 5px 8px;
  border: 0;
  border-bottom: 1px solid rgba(139, 148, 158, 0.16);
  vertical-align: top;
  word-break: break-word;
  line-height: 1.5;
}

:deep(.diff-lineno) {
  color: #8b949e;
  background: #161b22;
  border-top: 1px solid rgba(139, 148, 158, 0.25);
  border-bottom: 1px solid rgba(139, 148, 158, 0.25);
  font-weight: 600;
  font-size: 0.76rem;
}

:deep(.diff-marker) {
  width: 32px;
  color: #8b949e;
  text-align: center;
  background: #161b22;
  font-weight: 800;
  user-select: none;
}

:deep(.diff-deletedline),
:deep(.diff-side-deleted) {
  color: #ffdcd7;
  background: rgba(248, 81, 73, 0.18);
}

:deep(.diff-addedline),
:deep(.diff-side-added) {
  color: #aff5b4;
  background: rgba(46, 160, 67, 0.18);
}

:deep(.diff-context),
:deep(.diff-side-deleted),
:deep(.diff-side-added) {
  color: #c9d1d9;
}

:deep(.diffchange) {
  color: #f0f6fc;
  background: rgba(210, 153, 34, 0.45);
  border-radius: 3px;
  padding: 0 2px;
}

:deep(.diff-side-deleted .diffchange),
:deep(.diff-deletedline .diffchange) {
  background: rgba(248, 81, 73, 0.42);
}

:deep(.diff-side-added .diffchange),
:deep(.diff-addedline .diffchange) {
  background: rgba(46, 160, 67, 0.42);
}

:deep(.wiki-diff-table tr:hover td) {
  background-image: linear-gradient(rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.035));
}

.wiki-side {
  position: sticky;
  top: 88px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.side-panel {
  padding: 15px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}

.side-panel h3 {
  margin: 0 0 10px;
  color: var(--vp-c-text-1);
  font-size: 0.95rem;
}

.side-panel p {
  margin: 0;
  color: var(--vp-c-text-2);
  font-size: 0.85rem;
  line-height: 1.6;
}

.side-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.side-list div {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  color: var(--vp-c-text-2);
  font-size: 0.84rem;
}

.side-list span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.side-list strong {
  color: var(--vp-c-text-1);
}

.side-links {
  display: grid;
  gap: 8px;
}

.side-links a {
  color: var(--vp-c-brand-1);
  text-decoration: none;
  font-size: 0.86rem;
  font-weight: 600;
}

@media (max-width: 1180px) {
  .wiki-changes {
    width: 100%;
    max-width: 100%;
  }

  .wiki-layout {
    grid-template-columns: 1fr;
  }

  .wiki-side {
    position: static;
    order: -1;
  }

  .wiki-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .change-item {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .change-item__head {
    align-items: flex-start;
    flex-direction: column;
  }

  .change-item__title {
    white-space: normal;
  }
}
</style>
