const DEFAULT_APP_ID = 457140
const DEFAULT_LIMIT = 6
const MAX_LIMIT = 20
const CACHE_VERSION = 'v2'
const WORKSHOP_CACHE_TTL = 3600
const STEAM_COMMUNITY_ORIGIN = 'https://steamcommunity.com'
const STEAM_API_ORIGIN = 'https://api.steampowered.com'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400'
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS })
    }

    if (request.method !== 'GET') {
      return json({ error: 'method_not_allowed' }, 405)
    }

    const url = new URL(request.url)

    try {
      if (url.pathname === '/' || url.pathname === '/health') {
        return json({
          ok: true,
          service: 'steam-workshop',
          endpoints: ['/workshop', '/stats']
        })
      }

      if (url.pathname === '/workshop') {
        return handleWorkshop(url, env, ctx)
      }

      if (url.pathname === '/stats') {
        return handleStats(url, env, ctx)
      }

      return json({ error: 'not_found' }, 404)
    } catch (err) {
      return json({
        error: 'internal_error',
        message: err instanceof Error ? err.message : String(err)
      }, 500)
    }
  }
}

async function handleWorkshop(url, env, ctx) {
  const appid = readInt(url.searchParams.get('appid'), DEFAULT_APP_ID)
  const page = readInt(url.searchParams.get('page'), 1)
  const limit = clamp(readInt(url.searchParams.get('limit'), DEFAULT_LIMIT), 1, MAX_LIMIT)
  const sort = normalizeSort(url.searchParams.get('sort') || 'trend')
  const refresh = url.searchParams.get('refresh') === '1'
  const cacheKey = new Request(`${url.origin}/cache/${CACHE_VERSION}/workshop?appid=${appid}&page=${page}&limit=${limit}&sort=${sort}`)

  if (!refresh) {
    const cached = await caches.default.match(cacheKey)
    if (cached) return withCors(cached)
  }

  let items = []
  let source = 'steam_api'

  try {
    items = await queryWorkshopApi({ appid, page, limit, sort, env })
  } catch (err) {
    try {
      source = 'steam_render'
      items = await queryWorkshopRender({ appid, page, limit, sort })
    } catch {
      source = 'steam_html'
      items = await queryWorkshopHtml({ appid, page, limit, sort })
    }
  }

  const body = {
    ok: true,
    source,
    appid,
    page,
    limit,
    count: items.length,
    workshopUrl: `${STEAM_COMMUNITY_ORIGIN}/app/${appid}/workshop/`,
    items,
    time: new Date().toISOString()
  }

  const response = json(body, 200, {
    'Cache-Control': items.length ? `public, max-age=${WORKSHOP_CACHE_TTL}` : 'no-store'
  })

  if (items.length) {
    ctx.waitUntil(caches.default.put(cacheKey, response.clone()))
  }

  return response
}

async function handleStats(url, env, ctx) {
  const id = url.searchParams.get('id') || extractPublishedFileId(url.searchParams.get('url') || '')
  if (!id) return json({ error: 'missing_id' }, 400)

  const cacheKey = new Request(`${url.origin}/cache/stats?id=${id}`)
  const cached = await caches.default.match(cacheKey)
  if (cached) return withCors(cached)

  const detailUrl = `${STEAM_COMMUNITY_ORIGIN}/sharedfiles/filedetails/?id=${id}`
  const html = await fetchText(detailUrl)
  const stats = parseStats(html)

  const response = json({
    ok: true,
    id,
    url: detailUrl,
    stats,
    time: new Date().toISOString()
  }, 200, {
    'Cache-Control': 'public, max-age=1800'
  })

  ctx.waitUntil(caches.default.put(cacheKey, response.clone()))
  return response
}

async function queryWorkshopApi({ appid, page, limit, sort, env }) {
  const input = {
    appid,
    page,
    numperpage: limit,
    query_type: queryTypeForSort(sort),
    return_metadata: true,
    return_vote_data: true,
    return_tags: true,
    return_previews: true
  }

  if (env.STEAM_WEB_API_KEY) {
    input.key = env.STEAM_WEB_API_KEY
  }

  const params = new URLSearchParams({
    input_json: JSON.stringify(input)
  })

  const data = await fetchJson(`${STEAM_API_ORIGIN}/IPublishedFileService/QueryFiles/v1/?${params}`)
  const files = data?.response?.publishedfiledetails || []

  if (!files.length) {
    throw new Error('steam_api_empty')
  }

  return Promise.all(files.map(mapApiFile)).then(items => items.filter(Boolean))
}

async function queryWorkshopHtml({ appid, page, limit, sort }) {
  const params = new URLSearchParams({
    appid: String(appid),
    browsesort: sort,
    section: 'readytouseitems',
    actualsort: sort,
    p: String(page),
    numperpage: String(limit)
  })

  const html = await fetchText(`${STEAM_COMMUNITY_ORIGIN}/workshop/browse/?${params}`)
  const ids = extractPublishedFileIds(html).slice(0, limit)
  if (ids.length) {
    return queryPublishedFileDetails(ids)
  }

  return parseWorkshopItems(html, limit)
}

async function queryWorkshopRender({ appid, page, limit, sort }) {
  const start = Math.max(page - 1, 0) * limit
  const params = new URLSearchParams({
    appid: String(appid),
    browsesort: sort,
    section: 'readytouseitems',
    actualsort: sort,
    start: String(start),
    count: String(limit)
  })

  const data = await fetchJson(`${STEAM_COMMUNITY_ORIGIN}/workshop/browse/render/?${params}`)
  const html = data.results_html || data.html || ''
  const ids = extractPublishedFileIds(html).slice(0, limit)

  if (!ids.length) {
    throw new Error('steam_render_empty')
  }

  return queryPublishedFileDetails(ids)
}

async function queryPublishedFileDetails(ids) {
  const form = new URLSearchParams({
    itemcount: String(ids.length)
  })

  ids.forEach((id, index) => {
    form.set(`publishedfileids[${index}]`, id)
  })

  const data = await postFormJson(
    `${STEAM_API_ORIGIN}/ISteamRemoteStorage/GetPublishedFileDetails/v1/`,
    form
  )
  const files = data?.response?.publishedfiledetails || []

  if (!files.length) {
    throw new Error('published_file_details_empty')
  }

  return Promise.all(files.map(mapDetailsFile)).then(items => items.filter(Boolean))
}

async function mapApiFile(file) {
  const id = file.publishedfileid
  if (!id) return null
  const author = await resolveSteamAuthor(file.creator)

  return {
    id,
    title: decodeHtml(file.title || '未知模组'),
    url: `${STEAM_COMMUNITY_ORIGIN}/sharedfiles/filedetails/?id=${id}`,
    author,
    preview: normalizeSteamImage(
      file.preview_url ||
      file.preview_url_fullsize ||
      file.previews?.[0]?.url ||
      file.previews?.[0]?.preview_url ||
      file.previews?.[0]?.filename
    ),
    stats: {
      views: toNumberOrNull(file.views),
      subscriptions: toNumberOrNull(file.subscriptions),
      favorites: toNumberOrNull(file.favorited)
    },
    tags: Array.isArray(file.tags) ? file.tags.map(tag => tag.tag).filter(Boolean) : []
  }
}

async function mapDetailsFile(file) {
  const id = file.publishedfileid
  if (!id || Number(file.result) !== 1) return null
  const author = await resolveSteamAuthor(file.creator)

  return {
    id,
    title: decodeHtml(file.title || '未知模组'),
    url: `${STEAM_COMMUNITY_ORIGIN}/sharedfiles/filedetails/?id=${id}`,
    author,
    preview: normalizeSteamImage(file.preview_url || file.file_url),
    stats: {
      views: toNumberOrNull(file.views),
      subscriptions: toNumberOrNull(file.subscriptions),
      favorites: toNumberOrNull(file.favorited)
    },
    tags: Array.isArray(file.tags) ? file.tags.map(tag => tag.tag).filter(Boolean) : []
  }
}

async function resolveSteamAuthor(steamId) {
  if (!steamId) return 'Steam 创意工坊'

  try {
    const xml = await fetchText(`${STEAM_COMMUNITY_ORIGIN}/profiles/${steamId}/?xml=1`)
    const cdataName = firstMatch(xml, /<steamID><!\[CDATA\[([\s\S]*?)\]\]><\/steamID>/)
    const plainName = firstMatch(xml, /<steamID>([\s\S]*?)<\/steamID>/)
    const name = decodeHtml((cdataName || plainName || '').trim())

    return name || 'Steam 创意工坊'
  } catch {
    return 'Steam 创意工坊'
  }
}

function parseWorkshopItems(html, limit) {
  const itemBlocks = [...html.matchAll(/<div[^>]*class="[^"]*\bworkshopItem\b[^"]*"[^>]*>([\s\S]*?)(?=<div[^>]*class="[^"]*\bworkshopItem\b|<\/div>\s*<div[^>]*class="[^"]*\bworkshopBrowsePagingControls\b|$)/g)]
    .map(match => match[0])

  return itemBlocks.slice(0, limit).map(block => {
    const url = firstMatch(block, /href="([^"]*sharedfiles\/filedetails\/\?id=\d+[^"]*)"/)
    const id = extractPublishedFileId(url)
    const title = stripTags(firstMatch(block, /<div[^>]*class="[^"]*\bworkshopItemTitle\b[^"]*"[^>]*>([\s\S]*?)<\/div>/)) || '未知模组'
    const author = stripTags(firstMatch(block, /<div[^>]*class="[^"]*\bworkshopItemAuthorName\b[^"]*"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/)) || 'Steam 用户'
    const preview =
      firstMatch(block, /background-image:\s*url\(['"]?([^'")]+)['"]?\)/) ||
      firstMatch(block, /<img[^>]+class="[^"]*\bpreview_image\b[^"]*"[^>]+src="([^"]+)"/) ||
      firstMatch(block, /<img[^>]+src="([^"]+)"/)

    return {
      id,
      title: decodeHtml(title),
      url: absolutizeSteamUrl(url),
      author: decodeHtml(author),
      preview: normalizeSteamImage(preview),
      stats: {
        views: null,
        subscriptions: null,
        favorites: null
      },
      tags: []
    }
  }).filter(item => item.id)
}

function extractPublishedFileIds(html) {
  const ids = new Set()
  const patterns = [
    /sharedfiles\/filedetails\/\?id=(\d+)/g,
    /publishedfileid["':\s]+(\d+)/g,
    /data-publishedfileid=["']?(\d+)/g
  ]

  for (const pattern of patterns) {
    for (const match of html.matchAll(pattern)) {
      ids.add(match[1])
    }
  }

  return [...ids]
}

function parseStats(html) {
  const table = firstMatch(html, /<table class="stats_table">([\s\S]*?)<\/table>/)
  if (!table) {
    return {
      views: null,
      subscriptions: null,
      favorites: null
    }
  }

  const nums = [...table.matchAll(/<td>([\d,]+)<\/td>/g)].map(match =>
    Number(match[1].replace(/,/g, ''))
  )

  return {
    views: Number.isFinite(nums[0]) ? nums[0] : null,
    subscriptions: Number.isFinite(nums[1]) ? nums[1] : null,
    favorites: Number.isFinite(nums[2]) ? nums[2] : null
  }
}

async function fetchJson(url) {
  const res = await fetch(url, steamRequestInit('application/json'))
  if (!res.ok) throw new Error(`steam_request_failed:${res.status}`)
  return res.json()
}

async function postFormJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      'Accept': 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body,
    cf: {
      cacheTtl: WORKSHOP_CACHE_TTL,
      cacheEverything: true
    }
  })
  if (!res.ok) throw new Error(`steam_request_failed:${res.status}`)
  return res.json()
}

async function fetchText(url) {
  const res = await fetch(url, steamRequestInit('text/html'))
  if (!res.ok) throw new Error(`steam_request_failed:${res.status}`)
  return res.text()
}

function steamRequestInit(accept) {
  return {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      'Accept': accept,
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8'
    },
    cf: {
      cacheTtl: WORKSHOP_CACHE_TTL,
      cacheEverything: true
    }
  }
}

function normalizeSort(sort) {
  const allowed = new Set(['trend', 'popular', 'mostrecent', 'lastupdated', 'totaluniquesubscribers', 'totaluniquevisitor'])
  return allowed.has(sort) ? sort : 'trend'
}

function queryTypeForSort(sort) {
  if (sort === 'mostrecent' || sort === 'lastupdated') return 4
  if (sort === 'totaluniquesubscribers' || sort === 'popular') return 0
  return 3
}

function normalizeSteamImage(url) {
  if (!url) return null
  const absolute = absolutizeSteamUrl(url)
  return absolute || null
}

function absolutizeSteamUrl(url) {
  if (!url) return null
  if (url.startsWith('//')) return `https:${url}`
  if (url.startsWith('/')) return `${STEAM_COMMUNITY_ORIGIN}${url}`
  return url
}

function extractPublishedFileId(value) {
  return value.match(/[?&]id=(\d+)/)?.[1] || value.match(/^\d+$/)?.[0] || null
}

function firstMatch(value, regex) {
  return value.match(regex)?.[1] || ''
}

function stripTags(value) {
  return value.replace(/<[^>]*>/g, '').trim()
}

function decodeHtml(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim()
}

function toNumberOrNull(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function readInt(value, fallback) {
  const number = Number.parseInt(value || '', 10)
  return Number.isFinite(number) ? number : fallback
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...headers
    }
  })
}

function withCors(response) {
  const headers = new Headers(response.headers)
  Object.entries(CORS_HEADERS).forEach(([key, value]) => headers.set(key, value))
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  })
}
