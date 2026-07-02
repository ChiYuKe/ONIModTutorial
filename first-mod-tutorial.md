# 编写第一个 Mod：节能电解器

这一章做一个很小的 Mod：把电解器的功耗从 120W 改成 1W。

例子故意选得简单，因为第一步最重要的不是功能多复杂，而是确认项目能编译、能被游戏加载、补丁确实生效。

## 一、准备工作

在开始之前，先创建一个用于存放开发版 Mod 的目录：

* 路径：`%USERPROFILE%\Documents\Klei\OxygenNotIncluded\mods\`
* 操作：在这个目录下创建 `Dev` 文件夹。

## 二、安装项目模板

本教程推荐直接使用项目模板。模板会生成：

* `Mod.cs`：Mod 入口和一个最小 Harmony 补丁示例。
* `STRINGS.cs`：本地化字符串入口。
* `mod.yaml` / `mod_info.yaml`：Mod 元数据。
* Debug 输出路径：`%USERPROFILE%\Documents\Klei\OxygenNotIncluded\mods\Dev\<项目名>\`

### 安装方法

* [下载模板 .zip 文件](/templates/ONIModTemplate.zip)，不要解压。
* 放入 Visual Studio 项目模板目录：

```text
%USERPROFILE%\Documents\Visual Studio 2022\Templates\ProjectTemplates
```

<details>
  <summary>点击展开查看 ProjectTemplates 目录结构</summary>
  <br>
  <div align="center">
    <img src="/images/first-mod/Project.png" alt="ProjectTemplates 目录结构" width="600" />
  </div>
</details>

重启 Visual Studio 后，创建项目时搜索 `ONI Mod`。

<details>
  <summary>点击展开查看预览图</summary>
  <br>
  <div align="center">
    <img src="/images/first-mod/ModTemplate.png" alt="项目模板预览" width="600" />
  </div>
</details>

::: warning 检查游戏引用路径
模板默认引用这个游戏目录：

```text
D:\Program Files (x86)\Steam\steamapps\common\OxygenNotIncluded\OxygenNotIncluded_Data\Managed
```

如果你的《缺氧》不在这个位置，创建项目后打开 `.csproj`，修改 `GameManagedDir` 为你自己的 `Managed` 目录。
:::

## 三、创建项目

1. 打开 **Visual Studio**。
2. 选择 **创建新项目**，搜索 **ONI Mod**。
3. 项目名称填 `MyFirstMod`。
4. 创建完成后，确认项目中能看到 `Mod.cs`、`STRINGS.cs`、`mod.yaml` 和 `mod_info.yaml`。

## 四、确认游戏核心库

模板已经添加了常用引用。展开 **依赖项**，应该能看到类似下面的程序集：

* `0Harmony.dll`
* `Assembly-CSharp.dll`
* `Assembly-CSharp-firstpass.dll`
* `UnityEngine.CoreModule.dll`
* `UnityEngine.UI.dll`
* `Unity.TextMeshPro.dll`

如果 `Mod.cs` 里的 `HarmonyLib`、`KMod`、`UnityEngine` 仍然是红色，通常是 `GameManagedDir` 路径不对。改完 `.csproj` 后，右键项目选择 **重新加载项目**。

## 五、编写补丁代码

::: info 进阶指引
想继续了解补丁写法，可以先看 [Harmony 补丁整理](./harmony-reference.md#postfix)。
:::

打开模板生成的 `Mod.cs`，把示例补丁替换成下面的代码：

```csharp
using HarmonyLib;
using KMod;
using UnityEngine;

namespace MyFirstMod
{
    public sealed class Mod : UserMod2
    {
        public override void OnLoad(Harmony harmony)
        {
            base.OnLoad(harmony);
            Debug.Log("[MyFirstMod] Loaded");
        }

        // 告诉游戏：要在 ElectrolyzerConfig 的 CreateBuildingDef 执行完后动刀
        [HarmonyPatch(typeof(ElectrolyzerConfig), "CreateBuildingDef")]
        private static class ElectrolyzerPatch
        {
            // Postfix 代表后置补丁
            private static void Postfix(ref BuildingDef __result)
            {
                // 将电解器的功耗改为 1 瓦
                __result.EnergyConsumptionWhenActive = 1f;
                Debug.Log("电解器的功耗已被修改为 1 瓦");
            }
        }
    }
}
```

### 调试技巧

如果 Mod 运行不正常，先看游戏日志：

```text
%USERPROFILE%\AppData\LocalLow\Klei\Oxygen Not Included\player.log
```

## 六、编译与部署

1. 点击顶部菜单栏的 **生成 (Build)** -> **生成解决方案**，或者右键项目选择 **生成 (Build)**。
2. 模板会把 Debug 构建结果直接输出到：

```text
%USERPROFILE%\Documents\Klei\OxygenNotIncluded\mods\Dev\MyFirstMod\
```

3. 确认这个目录里有 `MyFirstMod.dll`、`mod.yaml` 和 `mod_info.yaml`。
4. 启动游戏，在 Mod 列表里启用 `MyFirstMod`。
