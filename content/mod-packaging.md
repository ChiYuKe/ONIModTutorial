# Mod 打包与发布

代码写完、资源齐了以后，需要把它们打包成玩家能直接用的 Mod。这一章讲目录结构、配置文件、本地测试和 Steam 上传。

## 最终目录结构

一个完整 Mod 的输出目录长这样：

```text
MyMod/
├── MyMod.dll                  # 编译好的 C# 代码
├── mod.yaml                   # Mod 元数据（必需）
├── mod_info.yaml              # Steam 描述（可选，但推荐）
├── anim/                      # 动画资源
│   └── assets/
│       └── MyBuilding/
│           ├── MyBuilding_anim.bytes
│           ├── MyBuilding_build.bytes
│           └── MyBuilding.png
├── elements/                  # 自定义元素数据（如有）
│   └── custom_elements.yaml
├── worldgen/                  # 世界生成（如有）
│   ├── features/
│   ├── subworlds/
│   └── worlds/
├── translations/              # 本地化翻译
│   ├── zh.po
│   └── en.po
└── assets/                    # 其他资源
    └── textures/
        └── MyElement.png
```

`dll` 和 `mod.yaml` 放在根目录是硬性要求，缺一不可。

## mod.yaml

这是 Mod 的身份证。游戏通过它识别 Mod 名称、版本、依赖和 DLC 兼容性。

```yaml
# 必填字段
staticID: MyMod.StaticID          # 全局唯一 ID，建议用命名空间风格
title: "我的第一个 Mod"            # 游戏内显示的名称
description: "一个示例 Mod。"      # 简短描述

# 版本信息
version: "1.0.0"
# 如果 Mod 需要更新，改这个版本号

# DLC 支持
# 不需要 DLC：空字符串
# 需要原版：空字符串
# 需要 Spaced Out：EXPANSION1_ID
requiredDlcId: ""
# 可选：禁止在某些 DLC 下运行
# forbiddenDlcIds:
#   - EXPANSION1_ID
```

`staticID` 是区分不同 Mod 的唯一标识。一旦发布**不要改它**，否则游戏和 Steam Workshop 会把它当成另一个 Mod。建议格式：`MyName.MyModName`。

## mod_info.yaml

这个文件给 Steam Workshop 看。它不影响游戏加载，但决定了 Mod 在 Steam 上的展示效果。

```yaml
# Steam Workshop 标题（可以跟 mod.yaml 的 title 不一样）
title: "我的第一个 Mod — Steam 展示标题"
# 详细描述，Steam 支持简单的格式
description: |
  这是 Mod 的详细描述。

  ## 功能
  - 新增一种自定义建筑
  - 新增一个配方

  支持中文和英文。

# 可选：标签
tags:
  - Buildings
  - Items
```

Steam 上的描述和 `mod.yaml` 的 `description` 可以不同。`mod_info.yaml` 面向模组平台的浏览者，`mod.yaml` 面向游戏内 Mod 列表。

## 编译配置

用 Visual Studio 或 Rider 开发时，确保输出目录正确。

**方案一：生成后复制（推荐）**

在项目里添加生成后事件，把 dll 和其他文件复制到游戏 Mod 目录：

```bash
# 生成后事件示例（Windows）
copy "$(TargetPath)" "C:\Users\$(Username)\Documents\Klei\OxygenNotIncluded\mods\Dev\MyMod\"
xcopy "$(ProjectDir)mod.yaml" "C:\Users\$(Username)\Documents\Klei\OxygenNotIncluded\mods\Dev\MyMod\" /Y
xcopy "$(ProjectDir)translations" "C:\Users\$(Username)\Documents\Klei\OxygenNotIncluded\mods\Dev\MyMod\translations\" /E /Y
xcopy "$(ProjectDir)anim" "C:\Users\$(Username)\Documents\Klei\OxygenNotIncluded\mods\Dev\MyMod\anim\" /E /Y
```

**方案二：直接输出到 Mod 目录**

把项目的输出路径设为游戏 Mod 目录。这样做的好处是不用手动复制。

游戏 Mod 目录位置：

- **本地开发 Mod：** `Documents\Klei\OxygenNotIncluded\mods\Dev\`
- **Steam 订阅 Mod：** `Documents\Klei\OxygenNotIncluded\mods\Steam\`
- **游戏内置 Mod（dev）：** `Documents\Klei\OxygenNotIncluded\mods\dev\`

开发时用 `Dev` 目录即可。

## 本地测试

开发期验证 Mod 能正常工作：

```text
1. 把整个 Mod 目录复制到 mods/Dev/
2. 启动游戏，在主菜单点"模组"
3. 确认 Mod 出现在列表中，启用它
4. 重启游戏（有些 Mod 热加载不了）
5. 进存档测试功能
6. 开新档验证完整流程（尤其是世界生成和科技树）
```

本地 Mod 目录里可以放多个 Mod，子目录名不影响 Mod 识别。

## 依赖声明

如果 Mod 依赖 PLib 或其他库，在 `mod.yaml` 里声明：

```yaml
# mod.yaml
staticID: MyMod.WithDependency

# 依赖其他 Mod 的 staticID
dependencies:
  - com.peterhan.plib
```

游戏会在加载你的 Mod 之前先加载依赖。如果依赖不存在或版本不匹配，Mod 管理器会提示。

## 发布到 Steam Workshop

```
1. 确认 mod.yaml 和 mod_info.yaml 都填写完整
2. 确认 staticID 不会再改
3. 把整个 Mod 目录打包成 zip（不要包含 .git、.cs、.csproj 等源码文件）
4. 在游戏 Mod 管理器中找到你的 Mod
5. 点击"上传到 Steam Workshop"
6. Steam 会打开 Workshop 管理页面，确认发布
```

第一次上传后，Steam 会生成一个 Workshop ID。后续更新时，`mod_info.yaml` 的修改会自动同步到 Steam 页面。

**不要上传源码。** zip 包里只需要 dll、mod.yaml、mod_info.yaml、anim、translations 和资源文件。

## 版本更新

版本号建议遵循 `主版本.次版本.修订号`：

```yaml
version: "1.0.0"
```

- **修订号**（第三位）：修 bug，不影响存档兼容性。
- **次版本**（第二位）：加新功能，通常兼容旧存档。
- **主版本**（第一位）：大改，可能不兼容旧存档。

改版本号后，Steam 会提示订阅者更新。

## 常见问题

**Mod 不显示在列表里** — 检查 `mod.yaml` 文件是否和 dll 在同一目录、`staticID` 是否填写。两个都对了还是看不到——看 `Player.log` 搜 Mod 名，通常有具体错误。

**上传 Steam 失败** — 检查 `mod.yaml` 格式（严格 YAML，缩进必须是空格不能是 Tab）、不要包含中文路径、zip 文件不要超过 Steam Workshop 大小限制（约 200MB）。

**本地测试正常但 Steam 订阅者报错** — 通常是文件路径或打包遗漏。确认 `anim`、`elements`、`translations` 等子目录都打进去了。Steam 版 Mod 的解压路径不一定和开发目录一致。

**其他 Mod 和我的冲突** — 使用唯一的 `staticID`（建议加个人标识前缀），不要用 `MyMod`、`TestMod` 这类泛用名。建筑 ID、元素 ID 同理——加上前缀区分。
