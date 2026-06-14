# 编写第一个 Mod：节能电解器

这一章做一个很小的 Mod：把电解器的功耗从 120W 改成 1W。

例子故意选得简单，因为第一步最重要的不是功能多复杂，而是确认项目能编译、能被游戏加载、补丁确实生效。

## 一、准备工作

在开始之前，先创建一个用于存放开发版 Mod 的目录：

* 路径：`%USERPROFILE%\Documents\Klei\OxygenNotIncluded\mods\`
* 操作：在这个目录下创建 `Dev` 文件夹。

## 二、创建项目

1. 打开 **Visual Studio 2022**。
2. 选择 **创建新项目**，搜索 **类库**，建议选择支持 **.NET Standard 2.1** 的类库模板。
3. 项目名称填 `MyFirstMod`。
4. 目标框架选择 **.NET Standard 2.1**。

## 三、导入游戏核心库

你需要把游戏的 `.dll` 文件添加到项目引用里，Visual Studio 才能识别《缺氧》的类型和方法。

1. 在 **解决方案资源管理器** 中右键 **引用 (References)**，选择 **添加引用**。
2. 点击 **浏览**，进入游戏目录：

```text
...\steamapps\common\OxygenNotIncluded\OxygenNotIncluded_Data\Managed\
```

3. 选中并添加这些文件：

* `Assembly-CSharp.dll`
* `Assembly-CSharp-firstpass.dll`
* `0Harmony.dll`
* `UnityEngine.dll`
* `UnityEngine.CoreModule.dll`

## 四、编写补丁代码

::: info 进阶指引
想继续了解补丁写法，可以先看 [Harmony 补丁整理](./harmony-reference.md#postfix)。
:::

删除项目自动生成的 `Class1.cs` 里的所有内容，粘贴下面的代码：

```csharp
using HarmonyLib;

namespace MyFirstMod
{
    // 告诉游戏：要在 ElectrolyzerConfig 的 CreateBuildingDef 执行完后动刀
    [HarmonyPatch(typeof(ElectrolyzerConfig), "CreateBuildingDef")]
    public class MyFirstPatch
    {
        // Postfix 代表后置补丁
        public static void Postfix(ref BuildingDef __result)
        {
            // 将电解器的功耗改为 1 瓦
            __result.EnergyConsumptionWhenActive = 1f;
            Debug.Log("电解器的功耗已被修改为 1 瓦");
        }
    }
}
```

### 调试技巧

如果 Mod 运行不正常，先看游戏日志：

```text
%USERPROFILE%\AppData\LocalLow\Klei\Oxygen Not Included\player.log
```

## 五、下载项目模板 (可选)

如果你不想从空项目开始，也可以直接用这份项目模板。下面的路径按 Visual Studio 2022 来写。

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

重启 Visual Studio 后，创建项目时就能看到这个模板。

<details>
  <summary>点击展开查看预览图</summary>
  <br>
  <div align="center">
    <img src="/images/first-mod/ModTemplate.png" alt="项目模板预览" width="600" />
  </div>
</details>

## 六、编译与部署

1. 点击顶部菜单栏的 **生成 (Build)** -> **生成解决方案**，或者右键项目选择 **生成 (Build)**。
2. 进入项目的 `bin/Debug` 目录，找到 `MyFirstMod.dll`。
3. 在 `Documents\Klei\OxygenNotIncluded\mods\Dev\` 中创建 `MyFirstMod` 文件夹。
4. 把 `MyFirstMod.dll` 放进去，并补上 `mod.yaml` 和 `mod_info.yaml`。
