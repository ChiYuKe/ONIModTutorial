# 新增物品

物品是最适合入门的实体：它可以掉在地上、被拾取、被储存，也可以继续扩展成食物、材料、装备或带自定义逻辑的特殊道具。

这一章用 `EntityTemplates.CreateLooseEntity()` 做一个普通掉落物，再补一个食物写法。

## 文件结构

```text
MyFirstItem/
├── MyFirstItemConfig.cs
├── MyFirstItem.cs
└── STRINGS.cs
```

`Config` 负责把物品注册到游戏里，`MyFirstItem` 是可选组件。只做普通物品时，不写组件也可以。

## 基础物品

新增物品继承 `IEntityConfig`：

```csharp
using System.Collections.Generic;
using UnityEngine;

namespace MyFirstItem
{
    public class MyFirstItemConfig : IEntityConfig
    {
        public const string ID = "MyFirstItem";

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
        public string[] GetDlcIds() => null;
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

如果物品需要自己的逻辑，可以写一个 `KMonoBehaviour`：

```csharp
using UnityEngine;

namespace MyFirstItem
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

然后在配置里 `go.AddOrGet<MyFirstItem>()`。组件只负责行为，名称、质量、动画这些仍然放在 `Config` 里。

## 食物物品

食物也是掉落物，只是额外接入 `EdiblesManager`：

```csharp
public GameObject CreatePrefab()
{
    GameObject go = EntityTemplates.CreateLooseEntity(
        ID,
        STRINGS.ITEMS.FOOD.MYFIRSTFOOD.NAME,
        STRINGS.ITEMS.FOOD.MYFIRSTFOOD.DESC,
        1f,
        false,
        Assets.GetAnim("my_first_food_kanim"),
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
    );

    return EntityTemplates.ExtendEntityToFood(go, foodInfo);
}
```

`1000f * 1000f` 是 1000 千卡。后面的 `1` 是品质，温度还是开尔文。

## 本地化文本

普通材料类物品可以放在 `ITEMS.INDUSTRIAL_PRODUCTS`：

```csharp
namespace MyFirstItem
{
    public static class STRINGS
    {
        public static class ITEMS
        {
            public static class INDUSTRIAL_PRODUCTS
            {
                public static class MYFIRSTITEM
                {
                    public static LocString NAME = "我的第一个物品";
                    public static LocString DESC = "一个用于测试实体注册的掉落物。";
                    public static LocString EFFECT = "可以被选择、拾取和储存。";
                }
            }
        }
    }
}
```

食物建议放到 `ITEMS.FOOD`，这样后面维护起来更清楚。

## 生成测试

进入开发模式后，可以用调试菜单生成物品。如果你在代码里找不到它，先检查三件事：

- `IEntityConfig` 类是不是 `public`。
- `ID` 有没有和别的实体重复。
- 动画文件名和动画状态名是不是存在。

确认能生成以后，再接配方、建筑产出或植物收获。物品本体越干净，后面越好排错。
