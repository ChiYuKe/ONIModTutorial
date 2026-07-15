<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'

interface GitHubCommit {
  sha: string
  html_url: string
  url: string
  author: {
    login: string
    avatar_url: string
    html_url: string
  } | null
  commit: {
    message: string
    author: {
      name: string
      date: string
    } | null
    committer: {
      name: string
      date: string
    } | null
  }
  stats?: {
    additions: number
    deletions: number
    total: number
  }
}

interface GitHubCommitFile {
  filename: string
  additions: number
  deletions: number
  changes: number
}

interface ModificationHistoryOptions {
  owner: string
  repo: string
  branch: string
  maxEntries: number
}

const defaultOptions: ModificationHistoryOptions = {
  owner: 'ChiYuKe',
  repo: 'ONIModTutorial',
  branch: 'main',
  maxEntries: 8
}

const { page, theme } = useData<any>()
const commits = ref<GitHubCommit[]>([])
const isLoading = ref(true)
const errorMessage = ref('')

let requestController: AbortController | null = null
let requestId = 0

const options = computed<ModificationHistoryOptions>(() => ({
  ...defaultOptions,
  ...(theme.value.modificationHistory || {})
}))

const currentPath = computed(() => page.value.relativePath || '')
const historyUrl = computed(() => {
  if (!currentPath.value) return '#'

  const encodedPath = currentPath.value
    .split('/')
    .map((segment: string) => encodeURIComponent(segment))
    .join('/')

  return `https://github.com/${options.value.owner}/${options.value.repo}/commits/${options.value.branch}/${encodedPath}`
})

const apiUrl = computed(() => {
  const params = new URLSearchParams({
    path: currentPath.value,
    sha: options.value.branch,
    per_page: String(Math.min(Math.max(options.value.maxEntries, 1), 20))
  })

  return `https://api.github.com/repos/${options.value.owner}/${options.value.repo}/commits?${params}`
})

const latestCommit = computed(() => commits.value[0])

function commitDate(commit: GitHubCommit) {
  return commit.commit.author?.date || commit.commit.committer?.date || ''
}

function commitMessage(commit: GitHubCommit) {
  return commit.commit.message.split(/\r?\n/, 1)[0] || '更新文档'
}

function authorName(commit: GitHubCommit) {
  return commit.author?.login || commit.commit.author?.name || commit.commit.committer?.name || '未知作者'
}

function formatRelativeTime(date: string) {
  const timestamp = Date.parse(date)
  if (Number.isNaN(timestamp)) return ''

  const elapsedSeconds = (timestamp - Date.now()) / 1000
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 365 * 24 * 60 * 60],
    ['month', 30 * 24 * 60 * 60],
    ['week', 7 * 24 * 60 * 60],
    ['day', 24 * 60 * 60],
    ['hour', 60 * 60],
    ['minute', 60],
    ['second', 1]
  ]

  const formatter = new Intl.RelativeTimeFormat('zh-CN', { numeric: 'always' })
  for (const [unit, seconds] of units) {
    if (Math.abs(elapsedSeconds) >= seconds || unit === 'second') {
      return formatter.format(Math.round(elapsedSeconds / seconds), unit)
    }
  }

  return ''
}

async function loadHistory() {
  const path = currentPath.value
  if (!path || page.value.isNotFound) {
    commits.value = []
    isLoading.value = false
    return
  }

  requestController?.abort()
  const controller = new AbortController()
  requestController = controller
  const currentRequestId = ++requestId

  commits.value = []
  errorMessage.value = ''
  isLoading.value = true

  try {
    const response = await fetch(apiUrl.value, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      },
      signal: controller.signal
    })

    if (!response.ok) {
      throw new Error(`GitHub API returned ${response.status}`)
    }

    const result = await response.json()
    if (!Array.isArray(result)) {
      throw new Error('GitHub API returned an unexpected response')
    }

    const commitsWithStats = await Promise.all(
      (result as GitHubCommit[]).map(async (commit) => {
        if (!commit.url) return commit

        try {
          const detailResponse = await fetch(commit.url, {
            headers: {
              Accept: 'application/vnd.github+json',
              'X-GitHub-Api-Version': '2022-11-28'
            },
            signal: controller.signal
          })

          if (!detailResponse.ok) return commit

          const detail = await detailResponse.json()
          const changedFile = Array.isArray(detail.files)
            ? (detail.files as GitHubCommitFile[]).find((file) => file.filename === path)
            : undefined

          return {
            ...commit,
            stats: changedFile
              ? {
                  additions: changedFile.additions,
                  deletions: changedFile.deletions,
                  total: changedFile.changes
                }
              : undefined
          } as GitHubCommit
        } catch (detailError) {
          if (detailError instanceof DOMException && detailError.name === 'AbortError') {
            throw detailError
          }
          return commit
        }
      })
    )

    if (currentRequestId === requestId) {
      commits.value = commitsWithStats
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return
    if (currentRequestId === requestId) {
      errorMessage.value = '暂时无法加载提交记录，请直接打开完整历史查看。'
    }
  } finally {
    if (currentRequestId === requestId) {
      isLoading.value = false
    }
  }
}

onMounted(() => {
  loadHistory()
})

watch(currentPath, (path, previousPath) => {
  if (path !== previousPath) {
    loadHistory()
  }
})

onBeforeUnmount(() => {
  requestController?.abort()
})
</script>

<template>
  <section
    v-if="currentPath && !page.isNotFound"
    class="modification-history"
    aria-labelledby="modification-history-title"
    :aria-busy="isLoading"
  >
    <div class="modification-history-card">
      <header class="modification-history-header">
        <div class="modification-history-title-wrap">
          <span class="modification-history-icon-wrap" aria-hidden="true">
            <svg class="modification-history-icon" viewBox="0 0 24 24">
              <path d="M3 12a9 9 0 1 0 3-6.7" />
              <path d="M3 4v5h5" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <span class="modification-history-heading">
            <span class="modification-history-label">页面活动</span>
            <strong id="modification-history-title">
              {{ latestCommit ? `最后编辑于 ${formatRelativeTime(commitDate(latestCommit))}` : '修改历史' }}
            </strong>
          </span>
        </div>

        <a
          class="modification-history-link"
          :href="historyUrl"
          target="_blank"
          rel="noreferrer"
        >
          查看 GitHub 历史
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14 5h5v5" />
            <path d="m19 5-8 8" />
            <path d="M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
          </svg>
        </a>
      </header>

      <p v-if="errorMessage" class="modification-history-message">
        {{ errorMessage }}
      </p>

      <ol v-else-if="commits.length" class="modification-history-list">
        <li v-for="commit in commits" :key="commit.sha" class="modification-history-item">
          <span class="modification-history-marker" aria-hidden="true" />
          <div class="modification-history-commit">
            <div class="modification-history-commit-line">
              <a
                class="modification-history-sha"
                :href="commit.html_url"
                target="_blank"
                rel="noreferrer"
              >{{ commit.sha.slice(0, 7) }}</a>
              <span class="modification-history-description">{{ commitMessage(commit) }}</span>
              <span
                v-if="commit.stats"
                class="modification-history-stats"
                :title="`增加 ${commit.stats.additions} 行，删除 ${commit.stats.deletions} 行`"
              >
                <span class="modification-history-additions">+{{ commit.stats.additions }}</span>
                <span class="modification-history-deletions">-{{ commit.stats.deletions }}</span>
              </span>
            </div>
            <span class="modification-history-author">
              <img
                v-if="commit.author?.avatar_url"
                :src="commit.author.avatar_url"
                :alt="authorName(commit)"
                loading="lazy"
              />
              <span v-else class="modification-history-avatar-placeholder">{{ authorName(commit).slice(0, 1) }}</span>
              <span>{{ authorName(commit) }}</span>
              <time :datetime="commitDate(commit)">{{ formatRelativeTime(commitDate(commit)) }}</time>
            </span>
          </div>
        </li>
      </ol>

      <p v-else class="modification-history-message">正在加载提交记录…</p>
    </div>
  </section>
</template>

<style scoped>
.modification-history {
  margin: 0 0 28px;
  border-left: 3px solid var(--vp-c-brand-1);
  padding-left: 12px;
}

.modification-history-card {
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  padding: 18px 20px 14px;
}

.modification-history-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  color: var(--vp-c-text-1);
  font-size: 14px;
}

.modification-history-title-wrap,
.modification-history-link {
  display: inline-flex;
  align-items: center;
}

.modification-history-title-wrap {
  gap: 10px;
}

.modification-history-icon,
.modification-history-link svg {
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.8;
}

.modification-history-icon {
  width: 20px;
  height: 20px;
  color: var(--vp-c-text-2);
}

.modification-history-link {
  flex-shrink: 0;
  gap: 8px;
  color: var(--vp-c-brand-1);
  font-size: 13px;
  font-weight: 500;
  text-decoration: none;
}

.modification-history-link:hover,
.modification-history-sha:hover {
  color: var(--vp-c-brand-2);
}

.modification-history-link svg {
  width: 16px;
  height: 16px;
}

.modification-history-chevron {
  margin-left: 2px;
  color: var(--vp-c-text-2);
  font-size: 18px;
  line-height: 12px;
}

.modification-history-list {
  position: relative;
  display: grid;
  gap: 13px;
  margin: 16px 0 2px;
  padding: 0 0 0 26px;
  list-style: none;
}

.modification-history-list::before {
  position: absolute;
  top: 5px;
  bottom: 5px;
  left: 7px;
  width: 1px;
  background: var(--vp-c-divider);
  content: '';
}

.modification-history-item {
  position: relative;
  min-width: 0;
}

.modification-history-marker {
  position: absolute;
  top: 5px;
  left: -23px;
  width: 8px;
  height: 8px;
  border: 2px solid var(--vp-c-text-3);
  border-radius: 50%;
  background: var(--vp-c-bg-soft);
}

.modification-history-commit {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 6px;
  min-width: 0;
  line-height: 20px;
  font-size: 13px;
}

.modification-history-sha {
  border-radius: 4px;
  background: var(--vp-c-bg-mute);
  padding: 1px 5px;
  color: var(--vp-c-brand-1);
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  text-decoration: none;
}

.modification-history-description {
  overflow: hidden;
  max-width: 100%;
  color: var(--vp-c-text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.modification-history-stats {
  display: inline-flex;
  gap: 5px;
  flex-shrink: 0;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 600;
}

.modification-history-additions {
  color: #1a9d5b;
}

.modification-history-deletions {
  color: #d95757;
}

.modification-history-author {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: 100%;
  color: var(--vp-c-text-2);
  font-size: 12px;
}

.modification-history-author img,
.modification-history-avatar-placeholder {
  width: 16px;
  height: 16px;
  border-radius: 50%;
}

.modification-history-author img {
  object-fit: cover;
}

.modification-history-avatar-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 10px;
}

.modification-history-author time {
  color: var(--vp-c-text-3);
}

.modification-history-message {
  margin: 16px 0 2px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

@media (max-width: 640px) {
  .modification-history-card {
    padding: 16px;
  }

  .modification-history-header {
    align-items: flex-start;
  }

  .modification-history-link {
    font-size: 0;
  }

  .modification-history-link svg {
    width: 18px;
    height: 18px;
  }

  .modification-history-chevron {
    display: none;
  }
}

/* 轻量化的活动面板：保留时间线，但减少边框、徽章和视觉噪音。 */
.modification-history {
  margin: 44px 0 28px;
  border: 0;
  padding: 0;
}

.modification-history-card {
  position: relative;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 18%, var(--vp-c-divider));
  border-radius: 16px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--vp-c-brand-soft) 26%, var(--vp-c-bg-soft)), var(--vp-c-bg-soft) 42%);
  padding: 20px 22px 18px;
  box-shadow: 0 10px 28px color-mix(in srgb, var(--vp-c-text-1) 7%, transparent);
}

.modification-history-card::before {
  position: absolute;
  top: 0;
  right: 22px;
  left: 22px;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--vp-c-brand-1), transparent);
  content: '';
  opacity: 0.7;
}

.modification-history-header {
  gap: 18px;
  border-bottom: 1px solid color-mix(in srgb, var(--vp-c-divider) 72%, transparent);
  padding-bottom: 16px;
  font-size: 14px;
}

.modification-history-title-wrap {
  gap: 11px;
  min-width: 0;
}

.modification-history-icon-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 24%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--vp-c-brand-soft) 70%, var(--vp-c-bg-soft));
}

.modification-history-icon {
  width: 17px;
  height: 17px;
  color: var(--vp-c-brand-1);
}

.modification-history-heading {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.modification-history-label {
  color: var(--vp-c-text-3);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
  line-height: 1;
  text-transform: uppercase;
}

.modification-history-heading strong {
  overflow: hidden;
  color: var(--vp-c-text-1);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.modification-history-link {
  gap: 6px;
  color: var(--vp-c-text-2);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.modification-history-link:hover {
  color: var(--vp-c-brand-1);
}

.modification-history-link svg {
  width: 15px;
  height: 15px;
}

.modification-history-list {
  gap: 2px;
  margin: 14px 0 0;
  padding-left: 28px;
}

.modification-history-list::before {
  top: 13px;
  bottom: 13px;
  left: 10px;
  background: color-mix(in srgb, var(--vp-c-brand-1) 22%, var(--vp-c-divider));
}

.modification-history-item {
  border-radius: 11px;
  padding: 8px 10px 8px 12px;
  transition: background 160ms ease, transform 160ms ease;
}

.modification-history-item:hover {
  background: color-mix(in srgb, var(--vp-c-brand-soft) 45%, transparent);
  transform: translateX(2px);
}

.modification-history-marker {
  top: 14px;
  left: -22px;
  width: 7px;
  height: 7px;
  border: 2px solid var(--vp-c-brand-1);
  background: var(--vp-c-bg-soft);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--vp-c-brand-soft) 65%, transparent);
}

.modification-history-item:first-child .modification-history-marker {
  background: var(--vp-c-brand-1);
}

.modification-history-commit {
  display: block;
  font-size: 13px;
  line-height: 19px;
}

.modification-history-commit-line {
  display: flex;
  align-items: baseline;
  min-width: 0;
  gap: 8px;
}

.modification-history-sha {
  flex: 0 0 auto;
  padding: 0;
  background: transparent;
  color: var(--vp-c-brand-1);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.modification-history-description {
  min-width: 0;
  max-width: none;
  color: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 500;
}

.modification-history-stats {
  margin-left: auto;
  gap: 6px;
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 700;
}

.modification-history-author {
  width: auto;
  margin-top: 3px;
  gap: 6px;
  color: var(--vp-c-text-3);
  font-size: 11px;
  line-height: 16px;
}

.modification-history-author img,
.modification-history-avatar-placeholder {
  width: 16px;
  height: 16px;
}

.modification-history-author time {
  margin-left: 2px;
}

.modification-history-message {
  margin: 14px 0 0;
  font-size: 12px;
}

@media (max-width: 640px) {
  .modification-history {
    margin-top: 34px;
  }

  .modification-history-card {
    border-radius: 14px;
    padding: 17px 16px 15px;
  }

  .modification-history-header {
    align-items: center;
    gap: 10px;
  }

  .modification-history-link {
    font-size: 0;
  }

  .modification-history-link svg {
    width: 17px;
    height: 17px;
  }

  .modification-history-commit-line {
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 2px 7px;
  }

  .modification-history-description {
    flex: 1 1 calc(100% - 70px);
    white-space: normal;
  }

  .modification-history-stats {
    margin-left: 0;
    padding-left: 0;
  }
}
</style>
