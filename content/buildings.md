---
testedGameBuild: 740622
targetFramework: netstandard2.1
apiVersion: 2
lastVerified: 2026-07-15
---

::: info 验证环境
本页已在游戏 Build 740622、.NET Standard 2.1、Mod API 2 下验证。
:::

# 新增建筑

这一章做一个真正会出现在建造菜单里的建筑。建筑和普通物品不一样，它要处理占格、材料、建造时间、电力、端口、储存、逻辑信号等内容，所以代码通常会拆成两部分：

- `IBuildingConfig`：告诉游戏这个建筑长什么样、占几格、需要什么材料。
- Harmony Patch：把建筑放进建造菜单，并解锁到某个科技里。

本章用一个小型功能建筑作为示例，只保留新增建筑最常用的骨架。

## 文件结构

```text
Building/
├── Building.csproj
├── Mod.cs
├── BuildingConfig.cs
├── STRINGS.cs
├── mod.yaml
└── mod_info.yaml
```

`BuildingConfig.cs` 管建筑本体，`Mod.cs` 负责注册入口和科技解锁，`STRINGS.cs` 放名称和描述。

## 建筑配置

新增建筑需要继承当前 DLL 中的 `IBuildingConfig` 基类。最少要实现三个阶段：

- `CreateBuildingDef()`：定义尺寸、动画、材料、建造规则。
- `ConfigureBuildingTemplate()`：给建筑预制体加组件。
- `DoPostConfigureComplete()`：在建筑完成配置后补运行组件。

当前版本的可编译配置位于 `examples/Building/BuildingConfig.cs`：

<<< @/examples/Building/BuildingConfig.cs{csharp}

先不要急着往里面塞功能。建筑能被注册、能建出来、能正常保存读取以后，再加自己的组件会稳很多。

## 加储存

示例在 `ConfigureBuildingTemplate()` 中加入 `Storage`，并使用当前 DLL 中存在的 `TUNING.STORAGEFILTERS.NOT_EDIBLE_SOLIDS` 作为过滤列表。完整代码见上方导入的 `examples/Building/BuildingConfig.cs`。

`capacityKg` 是容量，`storageFilters` 是允许放入的标签。比如只收种子可以用 `GameTags.Seed`，只收食物可以用 `GameTags.Edible`。

## 加电力

示例在 `CreateBuildingDef()` 中设置电力参数，并在 `ConfigureBuildingTemplate()` 中加入 `EnergyConsumer`。完整代码见 `examples/Building/BuildingConfig.cs`。

如果忘了 `EnergyConsumer`，建筑可能显示有电力口，但运行状态不对。

## 放进建造菜单

建筑配置写好以后，还需要告诉游戏：把它放到哪个分类里。

可编译的入口和两个补丁位于 `examples/Building/Mod.cs`：

<<< @/examples/Building/Mod.cs{csharp}

`"Base"` 是建造菜单分类，`"BasicRefinement"` 是科技 ID。想放到别的分类或科技里，可以先找一个原版建筑，看看它所在的分类和解锁科技，再照着填。

## 本地化文本

建筑菜单需要名称、描述和效果：

完整本地化声明位于 `examples/Building/STRINGS.cs`：

<<< @/examples/Building/STRINGS.cs{csharp}

注意类名通常使用大写 ID。示例中的 `BuildingConfig.ID = "ONITutorialBuilding"` 对应 `STRINGS.BUILDINGS.PREFABS.ONITUTORIALBUILDING`。

## 常见问题

建筑出现在菜单但不能建，多半是材料分类或科技解锁写错了。先把材料改成 `MATERIALS.ALL_METALS` 或 `MATERIALS.RAW_MINERALS` 测试。

建筑建出来后状态很怪，检查 `Operational`、`EnergyConsumer`、`Storage` 这些组件是不是放在了正确阶段。

动画不显示，先确认 `.anim`、`.build`、`.png` 都打进 `anim/assets`，并且 `Assets.GetAnim()` 使用的是 `xxx_kanim`。
