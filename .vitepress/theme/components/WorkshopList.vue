<script setup>
import { ref, onMounted } from 'vue'

const mods = ref([])
const loading = ref(true)
const errorMessage = ref('')
const activeSort = ref('trend')

const APP_ID = 457140
const PAGE_SIZE = 12
const DEFAULT_WORKSHOP_API_BASE = 'https://steam-workshop-worker.liukele015.workers.dev'
const WORKSHOP_API_BASE = (
  import.meta.env.VITE_WORKSHOP_API_BASE || DEFAULT_WORKSHOP_API_BASE
).replace(/\/$/, '')
const STEAM_WORKSHOP_HOME = `https://steamcommunity.com/app/${APP_ID}/workshop/`
const SORT_OPTIONS = [
  {
    value: 'trend',
    label: '最热门',
    description: '过去 3 个月内评价最高'
  },
  {
    value: 'totaluniquesubscribers',
    label: '最多人订阅',
    description: '订阅人数最多'
  },
  {
    value: 'lastupdated',
    label: '最新更新',
    description: '最近更新的模组'
  },
  {
    value: 'mostrecent',
    label: '最新',
    description: '最新发布的模组'
  }
]

function normalizeSteamImage(url) {
  if (!url) return 'https://placehold.co/400x240/1b1f29/d9dee7?text=Steam+Workshop'
  const absoluteUrl = url.startsWith('//') ? `https:${url}` : url
  if (absoluteUrl.includes('steamusercontent.com') || absoluteUrl.includes('steamstatic.com')) {
    return absoluteUrl
  }
  return `https://images.weserv.nl/?url=${encodeURIComponent(absoluteUrl)}`
}

function formatCount(value) {
  if (value === undefined || value === null || value === '') return null
  const number = Number(value)
  if (!Number.isFinite(number)) return String(value)
  return number.toLocaleString('zh-CN')
}

function formatAuthor(author) {
  const steamId = author?.match(/\d{12,}/)?.[0]
  if (!author || steamId) return 'Steam 创意工坊'
  return author
}

async function fetchWithTimeout(url, options = {}, timeout = 12000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal
    })
  } finally {
    clearTimeout(timer)
  }
}

function pickStat(stats, ...keys) {
  for (const key of keys) {
    const value = stats?.[key]
    if (value !== undefined && value !== null) return value
  }
  return null
}

function mapWorkshopFile(file) {
  const id = file.id || file.publishedfileid
  const stats = file.stats || {}

  return {
    title: file.title || '未知模组',
    link: file.url || `https://steamcommunity.com/sharedfiles/filedetails/?id=${id}`,
    author: formatAuthor(file.author || (file.creator ? `Steam ID ${file.creator}` : 'Steam 用户')),
    thumbnail: normalizeSteamImage(
      file.preview ||
      file.preview_url ||
      file.preview_url_fullsize ||
      file.previews?.[0]?.url ||
      file.previews?.[0]?.preview_url ||
      file.previews?.[0]?.filename
    ),
    stats: {
      visitors: formatCount(pickStat(stats, 'views', 'visitors') ?? file.views),
      subscribers: formatCount(pickStat(stats, 'subscriptions', 'subscribers') ?? file.subscriptions),
      favorites: formatCount(pickStat(stats, 'favorites', 'favorited') ?? file.favorited)
    }
  }
}

async function queryWorkshopFiles(sort = activeSort.value) {
  if (WORKSHOP_API_BASE) {
    const params = new URLSearchParams({
      appid: String(APP_ID),
      page: '1',
      limit: String(PAGE_SIZE),
      sort
    })

    const res = await fetchWithTimeout(`${WORKSHOP_API_BASE}/workshop?${params}`)
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)

    const data = await res.json()
    return (data.items || []).map(mapWorkshopFile).filter(mod => mod.link && mod.link !== '#')
  }

  const input = {
    appid: APP_ID,
    page: 1,
    numperpage: PAGE_SIZE,
    query_type: sort === 'mostrecent' || sort === 'lastupdated'
      ? 4
      : sort === 'totaluniquesubscribers'
        ? 0
        : 3,
    return_metadata: true,
    return_vote_data: true,
    return_previews: true
  }

  const params = new URLSearchParams({
    input_json: JSON.stringify(input)
  })

  const url = `https://api.steampowered.com/IPublishedFileService/QueryFiles/v1/?${params}`
  const res = await fetchWithTimeout(url)
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)

  const data = await res.json()
  const files = data?.response?.publishedfiledetails || []
  return files.map(mapWorkshopFile).filter(mod => mod.link && mod.link !== '#')
}

async function loadWorkshopMods(sort = activeSort.value) {
  loading.value = true
  errorMessage.value = ''

  try {
    mods.value = await queryWorkshopFiles(sort)
    if (!mods.value.length) {
      errorMessage.value = 'Steam 暂时没有返回创意工坊条目。'
    }
  } catch (err) {
    console.error('获取 Steam 创意工坊失败:', err)
    errorMessage.value = '创意工坊数据暂时获取失败，可以先直接打开 Steam 页面查看。'
  } finally {
    loading.value = false
  }
}

function selectSort(sort) {
  if (sort === activeSort.value && mods.value.length) return
  activeSort.value = sort
  loadWorkshopMods(sort)
}

onMounted(() => {
  loadWorkshopMods()
})
</script>

<template>
  <div class="workshop-container">
    <div class="workshop-sort" aria-label="创意工坊分类">
      <button
        v-for="option in SORT_OPTIONS"
        :key="option.value"
        type="button"
        class="workshop-sort__button"
        :class="{ 'workshop-sort__button--active': activeSort === option.value }"
        :aria-pressed="activeSort === option.value"
        :disabled="loading && activeSort === option.value"
        @click="selectSort(option.value)"
      >
        <span class="workshop-sort__label">{{ option.label }}</span>
        <span class="workshop-sort__description">{{ option.description }}</span>
      </button>
    </div>

    <div v-if="loading" class="state-box">
      正在连接 Steam 创意工坊...
    </div>

    <div v-else-if="errorMessage" class="state-box">
      <p>{{ errorMessage }}</p>
      <a :href="STEAM_WORKSHOP_HOME" target="_blank" rel="noreferrer">
        打开 Steam 创意工坊
      </a>
    </div>

    <div v-else class="mod-grid">
      <a
        v-for="mod in mods"
        :key="mod.link"
        :href="mod.link"
        target="_blank"
        rel="noreferrer"
        class="mod-card"
      >
        <div class="mod-img">
          <img :src="mod.thumbnail" :alt="mod.title" loading="lazy" />
        </div>

        <div class="mod-card__body">
          <div class="mod-card__title">{{ mod.title }}</div>
          <div class="mod-card__meta">{{ mod.author }}</div>

          <div class="mod-card__stats">
            <span v-if="mod.stats.visitors">浏览 {{ mod.stats.visitors }}</span>
            <span v-if="mod.stats.subscribers">订阅 {{ mod.stats.subscribers }}</span>
            <span v-if="mod.stats.favorites">收藏 {{ mod.stats.favorites }}</span>
            <span v-if="!mod.stats.visitors && !mod.stats.subscribers && !mod.stats.favorites">
              Steam 创意工坊
            </span>
          </div>
        </div>
      </a>
    </div>
  </div>
</template>

<style scoped>
.workshop-container {
  margin: 1.5rem 0;
  max-width: 920px;
}

.workshop-sort {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 22px;
  margin: 0 0 22px;
  border-bottom: 1px solid var(--vp-c-divider);
}

.workshop-sort__button {
  position: relative;
  display: grid;
  gap: 3px;
  min-width: 0;
  padding: 0 0 12px;
  color: var(--vp-c-text-2);
  text-align: left;
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: color 0.2s ease;
}

.workshop-sort__button::after {
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  background: var(--vp-c-brand-1);
  border-radius: 999px;
  content: '';
  opacity: 0;
  transform: scaleX(0.7);
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.workshop-sort__button:hover,
.workshop-sort__button--active {
  color: var(--vp-c-text-1);
}

.workshop-sort__button--active::after {
  opacity: 1;
  transform: scaleX(1);
}

.workshop-sort__button:disabled {
  cursor: wait;
}

.workshop-sort__label {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
}

.workshop-sort__description {
  min-height: 1.3em;
  color: var(--vp-c-text-2);
  font-size: 0.82rem;
  line-height: 1.3;
  white-space: nowrap;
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

.mod-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 900px) {
  .mod-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .workshop-sort {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px 16px;
  }

  .workshop-sort__label,
  .workshop-sort__description {
    white-space: normal;
  }

  .mod-grid {
    grid-template-columns: 1fr;
  }
}

.mod-card {
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow: hidden;
  text-decoration: none !important;
  transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease;
  min-width: 0;
}

.mod-card:hover {
  border-color: var(--vp-c-brand);
  transform: translateY(-2px);
  background: var(--vp-c-bg-mute);
}

.mod-img {
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
  border-bottom: 1px solid var(--vp-c-divider);
}

.mod-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.mod-card__body {
  padding: 14px 16px 16px;
}

.mod-card__title {
  color: var(--vp-c-text-1);
  font-weight: 700;
  font-size: 1rem;
  line-height: 1.35;
  min-height: 2.7em;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.mod-card__meta {
  color: var(--vp-c-text-2);
  font-size: 0.82rem;
  margin-top: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mod-card__stats {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  font-size: 0.78rem;
  color: var(--vp-c-text-2);
}

.mod-card__stats span {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  min-height: 28px;
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
