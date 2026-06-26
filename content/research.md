# 科技树

新建筑、新物品做出来以后，需要让玩家通过科技系统解锁。这一章讲两件事：把内容加到已有科技里，以及创建全新的科技节点。

## 两种路线

大多数 Mod 只需要**往已有科技里加解锁项**。只有当你想改变科技树结构——比如新增一条分支、插入中间节点、或做一个完全独立的主题页——才需要创建新科技节点。

建议先跑通第一种，确认建筑解锁正常，再考虑写新科技节点。

## 加到已有科技

在 `Db.Initialize` 后，找到目标科技，往 `unlockedItemIDs` 里加建筑 ID：

```csharp
using HarmonyLib;

namespace MyFirstBuilding
{
    [HarmonyPatch(typeof(Db), "Initialize")]
    public static class Db_Initialize_Patch
    {
        public static void Postfix()
        {
            Tech tech = Db.Get().Techs.TryGet("BasicRefinement");
            if (tech != null && !tech.unlockedItemIDs.Contains(MyBuildingConfig.ID))
            {
                tech.unlockedItemIDs.Add(MyBuildingConfig.ID);
            }
        }
    }
}
```

`TryGet` 比 `Get` 安全——科技 ID 写错不会崩，只会返回 null。

常用原版科技 ID：

| 科技 ID | 官方中文名 | 说明 |
|---|---|---|
| `FarmingTech` | 基础耕种 | 解锁农砖、藻类箱等基础种植设施 |
| `FineDining` | 食物制备 | 解锁电动烤炉和食物储存 |
| `BasicRefinement` | 蛮力精炼 | 解锁碎石机、智能储物箱 |
| `AdvancedResearch` | 高级研究 | 解锁超级计算机 |
| `SanitationSciences` | 卫生设备 | 解锁洗手盆、冲水马桶 |
| `TemperatureModulation` | 温度调节 | 解锁液温调节器、暖气片 |
| `LogicControl` | 智能家居 | 解锁信号线、开关等自动化基础 |
| `GenericSensors` | 通用传感器 | 解锁气压/温度/液压传感器 |
| `HVAC` | 暖通空调 | 解锁空调 |
| `LiquidTemperature` | 液体微调 | 解锁液温调节器 |

想知道某个原版建筑对应哪个科技，可以在源码里搜 `Db.Get().Techs.Get("科技ID").unlockedItemIDs.Add("建筑ID")`，或者直接看 `STRINGS.RESEARCH.TECHS` 里的科技描述。

## 创建新科技节点

如果需要新增科技，要在 `Db.Initialize` 后创建 `Tech` 对象，设置前置科技、解锁项和树节点。

### 第一步：定义文本

科技的 NAME 和 DESC 按固定路径读取：

```csharp
// 路径格式是固定的
STRINGS.RESEARCH.TECHS.MYNEWTECH.NAME
STRINGS.RESEARCH.TECHS.MYNEWTECH.DESC
```

对应的 STRINGS 类：

```csharp
public static class RESEARCH
{
    public static class TECHS
    {
        public static class MYNEWTECH
        {
            public static LocString NAME = "我的新科技";
            public static LocString DESC = "一个自定义科技节点的描述。";
        }
    }
}
```

### 第二步：创建 Tech 对象

```csharp
using HarmonyLib;
using Klei.AI;

namespace MyMod
{
    [HarmonyPatch(typeof(Db), "Initialize")]
    public static class Db_Initialize_Patch
    {
        public static void Postfix()
        {
            Techs techs = Db.Get().Techs;

            // 如果已经存在就先拿到，否则创建新的
            Tech myTech = techs.TryGet("MyNewTech");
            if (myTech == null)
            {
                myTech = new Tech("MyNewTech",
                    new List<string> { MyBuildingConfig.ID },
                    techs);
            }
            else
            {
                // 已存在则追加
                if (!myTech.unlockedItemIDs.Contains(MyBuildingConfig.ID))
                    myTech.unlockedItemIDs.Add(MyBuildingConfig.ID);
            }
        }
    }
}
```

`Tech` 构造的第三个参数是父 `ResourceSet`，永远传 `Db.Get().Techs`。

### 第三步：设置前置科技

```csharp
// 找到前置科技
Tech parent = techs.TryGet("BasicRefinement");
if (parent != null)
{
    myTech.requiredTech.Add(parent);    // 我需要 parent 完成
    parent.unlockedTech.Add(myTech);    // parent 完成后解锁我
}
```

`requiredTech` 是"我需要哪些科技完成"，`unlockedTech` 是反向的"我完成后解锁哪些科技"。这两条线**必须成对维护**，忘了写 `unlockedTech.Add()` 会导致 UI 连线断开。

### 第四步：设置研究消耗

每个科技的消耗通过 `costsByResearchTypeID` 字典控制：

```csharp
myTech.costsByResearchTypeID = new Dictionary<string, float>
{
    { "basic", 20f },      // 基础研究点
    { "advanced", 10f }    // 高级研究点
};
```

如果 `costsByResearchTypeID` 为空，会自动按 `tier` 查找默认消耗。`tier` 由 `Techs.GetTier(myTech)` 计算（最长前置链长度）。

常见研究点数类型：`"basic"`、`"advanced"`、`"space"`、`"nuclear"`、`"orbital"`。

### 第五步：放进科技树

科技树用 `ResourceTreeNode` 定位节点。最简单的做法——复用已有科技的 x 坐标，y 坐标偏移：

```csharp
ResourceTreeNode parentNode = parent.GetResourceTreeNode();
float x = parentNode.center.x + 200f;  // 往右偏移
float y = parentNode.center.y;

ResourceTreeNode myNode = new ResourceTreeNode
{
    Id = "MyNewTech",
    nodeX = x - 50f,
    nodeY = y - 25f,
    width = 100f,
    height = 50f
};

myTech.SetNode(myNode, parent.category);  // 和前置科技同一分类
```

`SetNode` 的第二个参数是分类 ID，和 `TechTreeTitle` 对应。常用分类有 `"_Food"`、`"_Power"`、`"_Computers"`、`"_Refining"`、`"_Medicine"`、`"_Liquid"`、`"_Gas"`。

### 第六步：画连线

节点之间的连线需要手动添加 `Edge`：

```csharp
parentNode.edges.Add(new ResourceTreeNode.Edge(
    new ResourceTreeNode.EdgePoint(parentNode.Id, parentNode.center.x, parentNode.center.y),
    new ResourceTreeNode.EdgePoint(myNode.Id, myNode.center.x, myNode.center.y),
    ResourceTreeNode.Edge.EdgeType.PolyLineEdge));
```

`EdgePoint` 四个参数：节点 ID、x 坐标、y 坐标、是否控制点（第一个和最后一个自动是端点）。

### 完整示例

把所有步骤合起来：

```csharp
[HarmonyPatch(typeof(Db), "Initialize")]
public static class Db_Initialize_Patch
{
    public static void Postfix()
    {
        Techs techs = Db.Get().Techs;

        // 1. 创建或获取科技
        Tech myTech = techs.TryGet("MyNewTech");
        if (myTech == null)
        {
            myTech = new Tech("MyNewTech",
                new List<string> { MyBuildingConfig.ID },
                techs);
        }

        // 2. 前置科技
        Tech parent = techs.TryGet("BasicRefinement");
        if (parent != null && !myTech.requiredTech.Contains(parent))
        {
            myTech.requiredTech.Add(parent);
            parent.unlockedTech.Add(myTech);
        }

        // 3. 研究消耗
        if (myTech.costsByResearchTypeID.Count == 0)
        {
            myTech.costsByResearchTypeID["basic"] = 20f;
            myTech.costsByResearchTypeID["advanced"] = 10f;
        }

        // 4. 树节点（在父节点右侧）
        ResourceTreeNode parentNode = parent.GetResourceTreeNode();
        float x = parentNode.center.x + 200f;
        float y = parentNode.center.y;

        ResourceTreeNode myNode = new ResourceTreeNode
        {
            Id = "MyNewTech",
            nodeX = x - 50f,
            nodeY = y - 25f,
            width = 100f,
            height = 50f
        };
        myTech.SetNode(myNode, parent.category);

        // 5. 连线
        parentNode.edges.Add(new ResourceTreeNode.Edge(
            new ResourceTreeNode.EdgePoint(parentNode.Id, parentNode.center.x, parentNode.center.y),
            new ResourceTreeNode.EdgePoint(myNode.Id, myNode.center.x, myNode.center.y),
            ResourceTreeNode.Edge.EdgeType.PolyLineEdge));
    }
}
```

## TechItem 是什么

`TechItem` 是"科技解锁的物品"的包装，把物品 ID、图标、描述绑定到一个科技上。`Tech.PostProcess()` 会自动把 `unlockedItemIDs` 里的字符串解析成 `TechItem`。

大多数 Mod 不需要手动创建 `TechItem`。只要把建筑 ID 加进 `unlockedItemIDs`，游戏会自动处理。

需要手动创建 `TechItem` 的场景：解锁的不是建筑而是概念、给物品自定义图标、或在 POI 中解锁。

## 常见问题

**科技树里看不到我的节点** — 检查 `SetNode` 是否调用了、节点坐标是否和其他节点重叠。多个节点堆在同一位置时，只能看到最上层那个。

**前置科技箭头不显示** — 检查 `Edge` 是否加了，`parent.unlockedTech.Add(myTech)` 是否写了。

**研究消耗不对** — 如果 `costsByResearchTypeID` 为空，系统会用 `tier` 查默认消耗表。手动设置了 `costsByResearchTypeID` 的优先级更高。

**添加新科技后科技树整体错位** — 每个节点的坐标是绝对的（在科技树画布上的像素坐标）。新节点要留够间距，避免和其他节点挤在一起。

**旧存档看不到新科技** — 新科技节点只在开新档或研究界面刷新时出现。已完成的科技不会被重新计算。
