# Steam Workshop Worker

Cloudflare Worker 接口，用来给文档站提供《缺氧》创意工坊数据。

## 接口

```text
GET /workshop?appid=457140&page=1&limit=6&sort=trend
GET /stats?id=1234567890
GET /stats?url=https://steamcommunity.com/sharedfiles/filedetails/?id=1234567890
GET /health
```

`/workshop` 会按顺序尝试三种来源：

1. `IPublishedFileService/QueryFiles`
2. `steamcommunity.com/workshop/browse/render`
3. 普通创意工坊 HTML 页面

第二种和第三种会先提取 `publishedfileid`，再通过 `ISteamRemoteStorage/GetPublishedFileDetails` 批量补齐标题、预览图和统计字段。

## 返回示例

```json
{
  "ok": true,
  "source": "steam_api",
  "appid": 457140,
  "page": 1,
  "limit": 6,
  "count": 6,
  "workshopUrl": "https://steamcommunity.com/app/457140/workshop/",
  "items": [
    {
      "id": "1234567890",
      "title": "Example Mod",
      "url": "https://steamcommunity.com/sharedfiles/filedetails/?id=1234567890",
      "author": "Steam ID 7656119...",
      "preview": "https://...",
      "stats": {
        "views": 1000,
        "subscriptions": 300,
        "favorites": 20
      },
      "tags": []
    }
  ]
}
```

## 部署

```powershell
npx wrangler deploy workers/steam-workshop-worker.js --name oni-workshop-api
```

如果你有 Steam Web API key，可以给 Worker 加密钥。没有也能运行，只是 Steam API 不可用时会走 HTML 兜底。

```powershell
npx wrangler secret put STEAM_WEB_API_KEY
```

前端使用时，把 Worker 地址写到环境变量：

```text
VITE_WORKSHOP_API_BASE=https://steam-workshop-worker.liukele015.workers.dev
```
