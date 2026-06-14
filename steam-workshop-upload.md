# Steam 创意工坊上传

配置好 `mod_info.yaml` 之后，就可以用《缺氧》附带的工具把 Mod 上传到 Steam 创意工坊。

## 一、上传工具

<div align="center">
  <img src="/images/steam-upload/Tool.png" alt="Mod 上传工具" width="600" />
</div>

这个工具可以在 Steam 库里找到，属于《缺氧》随游戏提供的上传工具。

## 二、上传已有 Mod

打开工具后，选择准备发布的 Mod 文件夹：

<div align="center">
  <img src="/images/steam-upload/Tool_1.png" alt="发布界面" width="600" />
</div>

按照界面编号依次填写：

* <Badge type="danger" text="1" /> **选择项目**：选择准备上传的 Mod 文件夹。
* <Badge type="danger" text="2" /> **确认路径**：确认显示的是完整 Mod 目录。
* <Badge type="danger" text="3" /> **预览图**：选择 Mod 文件夹里的 `preview.png`，建议尺寸 `512x512`。
* <Badge type="danger" text="4" /> **Mod 名称**：填写创意工坊页面上显示的标题。

::: warning 注意事项
1. 上传前确认 `mod_info.yaml` 位于 Mod 文件夹根目录。
2. 预览图不要超过 1MB，否则 Steam 可能上传失败。
3. 更新版本时记得同步修改 `mod_info.yaml` 中的 `version` 字段。
:::

## 三、图片、标题与描述

创意工坊页面可以继续编辑标题、描述、截图和视频。描述区支持一部分 Steam BBCode，常用写法如下：

```text
[h1]标题[/h1]
[url=链接]链接文字[/url]
[img=图片链接]图片[/img]
[hr/]
[list]
[*]列表项 1[/*]
[*]列表项 2[/*]
[/list]
[br/]
```

截图和宣传图建议使用 `16:9` 比例，例如 `1920x1080`。
