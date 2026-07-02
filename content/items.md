# 新增物品、食物与 Buff

物品是最适合入门的实体：它可以掉在地上、被拾取、被储存，也可以继续扩展成食物、材料、装备或带自定义逻辑的特殊道具。

这一章对应示例项目 `FoodandFoodBuffTutorialCase`。示例里有三个重点：

- `MyFirstItemConfig`：普通掉落物。
- `MyFirstFoodConfig`：可以吃的食物。
- `ModEffects`：吃食物后给复制人添加的 Buff。

完整示例代码在 GitHub：[FoodandFoodBuffTutorialCase](https://github.com/ChiYuKe/ONI-Mods/tree/master/TutorialCase/FoodandFoodBuffTutorialCase)

## 文件结构

```text
FoodandFoodBuffTutorialCase/
├── Components/
│   └── MyFirstItem.cs
├── Effects/
│   └── ModEffects.cs
├── Items/
│   ├── MyFirstFoodConfig.cs
│   └── MyFirstItemConfig.cs
├── Tool/
│   └── KModEffectConfigurator.cs
├── anim/
│   └── assets/
│       ├── my_first_item/
│       └── scml/
├── FoodandFoodBuffTutorialCase.csproj
├── Mod.cs
└── STRINGS.cs
```

示例项目使用 `my_first_item_kanim` 动画。动画资源放在 `anim/assets` 下，并由项目文件复制到 Mod 输出目录。


## 基础物品

`Items/MyFirstItemConfig.cs` 负责注册普通掉落物：

```csharp
using System.Collections.Generic;
using FoodandFoodBuffTutorialCase.Components;
using UnityEngine;

namespace FoodandFoodBuffTutorialCase.Items
{
    public class MyFirstItemConfig : IEntityConfig
    {
        public const string ID = "MyFirstItem";
        private static readonly string[] AvailableDlcIds = { "", "EXPANSION1_ID" };

        public GameObject CreatePrefab()
        {
            GameObject go = EntityTemplates.CreateLooseEntity(
                ID,
                STRINGS.ITEMS.INDUSTRIAL_PRODUCTS.MYFIRSTITEM.NAME,
                STRINGS.ITEMS.INDUSTRIAL_PRODUCTS.MYFIRSTITEM.DESC,
                5f,
                true,
                Assets.GetAnim("my_first_item_kanim"),
                "object",
                Grid.SceneLayer.Front,
                EntityTemplates.CollisionShape.RECTANGLE,
                0.6f,
                0.6f,
                true,
                0,
                SimHashes.Creature,
                new List<Tag> { GameTags.IndustrialIngredient }
            );

            go.AddOrGet<KSelectable>();
            go.AddOrGet<MyFirstItem>();

            return go;
        }

        public void OnPrefabInit(GameObject inst) { }
        public void OnSpawn(GameObject inst) { }

        public string[] GetDlcIds()
        {
            return AvailableDlcIds;
        }
    }
}
```

`CreateLooseEntity()` 里几个参数最容易写错：

- `ID`：全局唯一，后面找预制体、配方、储存过滤都会用它。
- `mass`：物品质量，单位是千克。
- `Assets.GetAnim()`：动画文件名，要带 `_kanim`。
- `"object"`：动画状态名。掉落物通常用这个。
- `SimHashes.Creature`：实体的默认元素。很多非材料类掉落物都会先用它。
- `GameTags.IndustrialIngredient`：决定它能被哪些储存、配方或建筑识别。

## 自定义组件

`Components/MyFirstItem.cs` 是一个最小组件，用来确认物品生成时逻辑真的跑到了：

```csharp
using UnityEngine;

namespace FoodandFoodBuffTutorialCase.Components
{
    public class MyFirstItem : KMonoBehaviour
    {
        protected override void OnSpawn()
        {
            base.OnSpawn();
            Debug.Log("[MyFirstItem] spawned");
        }
    }
}
```

然后在配置里调用 `go.AddOrGet<MyFirstItem>()`。组件只负责行为，名称、质量、动画这些仍然放在 `Config` 里。

## 注册 Buff

食物效果要先注册进 `Db.Get().effects`。示例项目用 `Tool/KModEffectConfigurator.cs` 包了一层工具类，这样注册 Buff 时不用每次手写 `new Effect(...)` 和 `new AttributeModifier(...)`。

工具类最关键的是 `ApplyTo()`：它创建 `Effect`，把属性修正塞进 `effect.SelfModifiers`，最后注册到 `modifierSet.effects`。

然后在 `Effects/ModEffects.cs` 里用链式写法注册 Buff：

```csharp
using KModTool;
using System.Collections.Generic;

namespace FoodandFoodBuffTutorialCase.Effects
{
    public static class ModEffects
    {
        public const string WELL_FED_EXAMPLE = "WellFedExample";

        public static void RegisterAll(ModifierSet modifierSet)
        {
            new KModEffectConfigurator(WELL_FED_EXAMPLE, 600f, false)
                .SetEffectName(STRINGS.DUPLICANTS.MODIFIERS.WELLFEDEXAMPLE.NAME)
                .SetEffectDescription(STRINGS.DUPLICANTS.MODIFIERS.WELLFEDEXAMPLE.DESCRIPTION)
                .AddAttributeModifier(Db.Get().Attributes.Athletics.Id, 2f)
                .ApplyTo(modifierSet);

            // 原版写法如下。这里注释掉，是为了展示 KModEffectConfigurator 背后做了什么。
            //
            // Effect effect = new Effect(
            //     WELL_FED_EXAMPLE,
            //     STRINGS.DUPLICANTS.MODIFIERS.WELLFEDEXAMPLE.NAME,
            //     STRINGS.DUPLICANTS.MODIFIERS.WELLFEDEXAMPLE.DESCRIPTION,
            //     600f,
            //     true,
            //     true,
            //     false);
            //
            // effect.SelfModifiers = new List<AttributeModifier>
            // {
            //     new AttributeModifier(
            //         Db.Get().Attributes.Athletics.Id,
            //         2f,
            //         STRINGS.DUPLICANTS.MODIFIERS.WELLFEDEXAMPLE.NAME)
            // };
            //
            // modifierSet.effects.Add(effect);
        }
    }
}
```

`600f` 是持续时间，单位是游戏秒。`AddAttributeModifier(Db.Get().Attributes.Athletics.Id, 2f)` 表示给复制人临时增加 2 点 `Athletics` 运动属性。

这里的 Effect ID 是 `WellFedExample`，所以本地化路径会对应到 `STRINGS.DUPLICANTS.MODIFIERS.WELLFEDEXAMPLE.NAME` 和 `DESCRIPTION`。如果你把 ID 写成 `FoodandFoodBuffTutorialCase_WellFedExample`，默认路径就会变成 `FOODANDFOODBUFFTUTORIALCASE_WELLFEDEXAMPLE`，和下面的 `WELLFEDEXAMPLE` 对不上。

## Mod 入口

在 `Mod.cs` 里做两件事：

- 等 `Db.Initialize` 之后注册 Buff。
- 等 `Localization.Initialize` 之后注册 `STRINGS`，让 `LocString` 进入游戏本地化系统。

```csharp
using System;
using System.IO;
using System.Reflection;
using FoodandFoodBuffTutorialCase.Effects;
using HarmonyLib;
using KMod;
using UnityEngine;

namespace FoodandFoodBuffTutorialCase
{
    public sealed class Mod : UserMod2
    {
        public override void OnLoad(Harmony harmony)
        {
            base.OnLoad(harmony);
            Debug.Log("[FoodandFoodBuffTutorialCase] Loaded");
        }

        [HarmonyPatch(typeof(Db), nameof(Db.Initialize))]
        private static class DbInitializePatch
        {
            private static void Postfix(Db __instance)
            {
                ModEffects.RegisterAll(__instance);
                Debug.Log("[FoodandFoodBuffTutorialCase] Db initialized");
            }
        }

        [HarmonyPatch(typeof(Localization), nameof(Localization.Initialize))]
        private static class LocalizationInitializePatch
        {
            private static void Postfix()
            {
                Localize(typeof(STRINGS));
            }
        }

        public static void Localize(Type root, bool generateTemplate = false)
        {
            Localization.RegisterForTranslation(root);
            LocString.CreateLocStringKeys(root, null);

            string modDirectory = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
            string translationsDirectory = Path.Combine(modDirectory, "translations");
            Localization.Locale locale = Localization.GetLocale();
            string localeCode = locale != null ? locale.Code : "en";
            string poFile = Path.Combine(translationsDirectory, localeCode + ".po");

            if (File.Exists(poFile))
            {
                Localization.OverloadStrings(Localization.LoadStringsFile(poFile, false));
            }

            if (generateTemplate)
            {
                Localization.GenerateStringsTemplate(root, translationsDirectory);
            }
        }
    }
}
```

效果不要太早注册。`Db.Initialize` 后属性、效果集合都已经准备好，更稳。

本地化也不要只写 `STRINGS.cs` 就结束。没有 `Localization.RegisterForTranslation()` 和 `LocString.CreateLocStringKeys()`，很多地方会显示 key 或空文本。

## 食物物品

`Items/MyFirstFoodConfig.cs` 也是一个 `IEntityConfig`，只是最后用 `EntityTemplates.ExtendEntityToFood()` 把掉落物扩展成食物：

```csharp
using System.Collections.Generic;
using FoodandFoodBuffTutorialCase.Effects;
using UnityEngine;

namespace FoodandFoodBuffTutorialCase.Items
{
    public class MyFirstFoodConfig : IEntityConfig
    {
        public const string ID = "MyFirstFood";
        private static readonly string[] AvailableDlcIds = { "", "EXPANSION1_ID" };

        public GameObject CreatePrefab()
        {
            GameObject go = EntityTemplates.CreateLooseEntity(
                ID,
                STRINGS.ITEMS.FOOD.MYFIRSTFOOD.NAME,
                STRINGS.ITEMS.FOOD.MYFIRSTFOOD.DESC,
                1f,
                false,
                Assets.GetAnim("my_first_item_kanim"),
                "object",
                Grid.SceneLayer.Front,
                EntityTemplates.CollisionShape.RECTANGLE,
                0.8f,
                0.5f,
                true,
                0,
                SimHashes.Creature
            );

            EdiblesManager.FoodInfo foodInfo = new EdiblesManager.FoodInfo(
                ID,
                1000f * 1000f,
                1,
                255.15f,
                277.15f,
                4800f,
                true
            ).AddEffects(
                new List<string> { ModEffects.WELL_FED_EXAMPLE },
                AvailableDlcIds
            );

            return EntityTemplates.ExtendEntityToFood(go, foodInfo);
        }

        public void OnPrefabInit(GameObject inst) { }
        public void OnSpawn(GameObject inst) { }

        public string[] GetDlcIds()
        {
            return AvailableDlcIds;
        }
    }
}
```

`1000f * 1000f` 是 1000 千卡。后面的 `1` 是品质，温度仍然是开尔文。

`AddEffects()` 的第二个参数是 DLC ID 数组。示例里的 `{ "", "EXPANSION1_ID" }` 表示原版和眼冒金星 DLC 都可用。

## 本地化文本

`STRINGS.cs` 里要同时放普通物品、食物和 Buff 文本：

```csharp
using FoodandFoodBuffTutorialCase.Items;

namespace FoodandFoodBuffTutorialCase
{
    public static class STRINGS
    {
        public static class ITEMS
        {
            public static class INDUSTRIAL_PRODUCTS
            {
                public static class MYFIRSTITEM
                {
                    public static LocString NAME = global::STRINGS.UI.FormatAsLink("我的第一个物品", MyFirstItemConfig.ID);
                    public static LocString DESC = "一个用于测试实体注册的掉落物。";
                }
            }

            public static class FOOD
            {
                public static class MYFIRSTFOOD
                {
                    public static LocString NAME = global::STRINGS.UI.FormatAsLink("我的第一个食物", MyFirstFoodConfig.ID);
                    public static LocString DESC = "一个会给复制人添加示例增益的测试食物。";
                }
            }
        }

        public static class DUPLICANTS
        {
            public static class MODIFIERS
            {
                public static class WELLFEDEXAMPLE
                {
                    public static LocString NAME = "吃得很开心";
                    public static LocString DESCRIPTION = "运动属性暂时提高。";
                    public static LocString TOOLTIP = "运动属性暂时提高。";
                }
            }
        }
    }
}
```

普通材料类物品放在 `ITEMS.INDUSTRIAL_PRODUCTS`，食物放在 `ITEMS.FOOD`，复制人的 Buff 文本放在 `DUPLICANTS.MODIFIERS`。

## 生成测试

进入开发模式后，可以用调试菜单生成 `MyFirstItem` 和 `MyFirstFood`。如果代码里找不到它，先检查几件事：

- `IEntityConfig` 类是不是 `public`。
- `.csproj` 里有没有把新增 `.cs` 文件加进 `<Compile Include="..." />`。
- `ID` 有没有和别的实体重复。
- 动画文件名和动画状态名是不是存在。
- `ModEffects.RegisterAll(__instance)` 有没有在 `Db.Initialize` 后执行。

能生成食物以后，让复制人吃掉它，再看复制人属性面板里有没有“吃得很开心”这个效果。
