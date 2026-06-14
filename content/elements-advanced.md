# 元素深度教程

基础元素教程里已经能注册一个固体元素。进阶时真正麻烦的是三件事：物性、材质、相变。元素一旦进入模拟层，写错数值不只是显示问题，还可能影响热量、管道、建筑材料和存档。

这一章继续沿用 `AuroraCrystal`，讲怎么把它写得更像游戏里的正式元素。

## 先定状态

元素有三类常见状态：

- `Solid`：最适合入门，可以做矿物、建筑材料、掉落物。
- `Liquid`：要考虑流动、管道颜色、凝固和汽化。
- `Gas`：要考虑扩散、吸入、管道和气压。

建议先把固体跑通，再扩展液体和气体。固体失败通常只是看不见或不能生成；液体气体失败时，可能会在模拟层刷日志。

## 物性字段

`elements/custom_elements.yaml` 里最常改的是这些：

```yaml
elementId: AuroraCrystal
state: Solid
specificHeatCapacity: 0.5
thermalConductivity: 1.2
defaultTemperature: 290
defaultMass: 200
maxMass: 500
hardness: 20
highTemp: 1200
highTempTransitionTarget: Magma
materialCategory: BuildableRaw
tags:
- BuildableRaw
```

常用理解：

- `specificHeatCapacity`：比热容，越高越难升温降温。
- `thermalConductivity`：导热率，越高越容易传热。
- `highTemp` / `lowTemp`：相变温度。
- `highTempTransitionTarget` / `lowTempTransitionTarget`：相变目标。
- `materialCategory`：材料分类，影响建筑材料筛选。
- `tags`：游戏系统识别它的方式，储存、配方、建筑都会用。

不要一开始就把数值写得很极端。先抄一个接近用途的原版元素，再改 20% 左右测试。

## 材料分类

如果元素要当建筑材料，`materialCategory` 和 `tags` 都要对。

```yaml
materialCategory: BuildableRaw
tags:
- BuildableRaw
```

常见分类：

- `BuildableRaw`：普通原材料。
- `Metal`：金属矿石。
- `RefinedMetal`：精炼金属。
- `ConsumableOre`：可消耗矿物。
- `Filter`：过滤介质。

如果建筑菜单里看不到这个材料，先检查分类，再检查元素实体是否已经注册成矿物。

## 相变链

固体变液体可以这样写：

```yaml
highTemp: 900
highTempTransitionTarget: MoltenAuroraCrystal
```

然后再注册一个液体元素：

```yaml
- elementId: MoltenAuroraCrystal
  state: Liquid
  defaultTemperature: 920
  lowTemp: 880
  lowTempTransitionTarget: AuroraCrystal
  highTemp: 1600
  highTempTransitionTarget: AuroraCrystalGas
```

相变目标必须存在。目标元素没注册，游戏加载时就会报错，或者进入世界后出现无法解析的元素。

## Substance 补丁

yaml 只解决物性，显示还要补 `Substance`。固体可以先复用原版材质：

```csharp
[HarmonyPatch(typeof(Assets), "SubstanceListHookup")]
public static class AuroraCrystalSubstancePatch
{
    public static void Postfix()
    {
        Element element = ElementLoader.FindElementByHash(ModElements.AuroraCrystal);
        Substance source = Assets.instance.substanceTable.GetSubstance(SimHashes.Granite);

        Material material = new Material(source.material)
        {
            name = "matAuroraCrystal"
        };

        Color32 color = new Color32(102, 220, 255, 255);
        element.substance.material = material;
        element.substance.anim = source.anim;
        element.substance.colour = color;
        element.substance.uiColour = color;
        element.substance.conduitColour = color;
    }
}
```

液体和气体也可以复用原版 Substance，再改颜色。先不要急着自己写 shader。

## 自定义贴图

贴图建议放在：

```text
assets/
└── textures/
    └── AuroraCrystal.png
```

读取后赋给材质：

```csharp
Texture2D texture = LoadTexture("AuroraCrystal.png");
if (texture != null)
{
    material.mainTexture = texture;
}
```

贴图失败时，不要让整个元素注册中断。记录警告，然后继续用原版材质，至少能进游戏测试物性。

## 生成到世界

元素注册完成后，只是“游戏认识它”。想让它在新地图里自然出现，还要接世界生成。缺氧自己的世界生成资源在：

```text
D:/Program Files (x86)/Steam/steamapps/common/OxygenNotIncluded/
└── OxygenNotIncluded_Data/
    └── StreamingAssets/
        ├── elements/
        └── worldgen/
            ├── biomes/
            ├── features/
            ├── subworlds/
            └── worlds/
```

Mod 里不需要复制完整的官方 `worldgen`，只要按需要放对应的子目录即可。比如一个专门添加新地图和新矿脉的 Mod，可以整理成这样：

```text
MyWorldgenMod/
└── worldgen/
    ├── features/
    │   └── rift/
    │       └── AuroraCrystalPocket.yaml
    ├── subworlds/
    │   └── rift/
    │       └── VacuumRift.yaml
    └── worlds/
        └── VerdantRift.yaml
```

### 方法一：做一个矿脉 Feature

如果只是想让新元素以矿脉、晶簇、团块的形式出现，最推荐先做 feature。比如 `worldgen/features/rift/AuroraCrystalPocket.yaml`：

```yaml
tags:
  - AllowExceedNodeBorders
shape: Blob
borders:
  - 1
  - 2
blobSize:
  min: 10
  max: 18
ElementChoiceGroups:
  RoomCenterElements:
    selectionMethod: WeightedResample
    choices:
      - element: AuroraCrystal
        weight: 1
        overrides:
          massOverride: 200
          temperatureOverride: 290
  RoomBorderChoices0:
    selectionMethod: WeightedResample
    choices:
      - element: Granite
        weight: 2
      - element: AuroraCrystal
        weight: 1
        overrides:
          massOverride: 200
          temperatureOverride: 290
```

关键是 `element: AuroraCrystal`。这里必须和 `custom_elements.yaml` 里的 `elementId` 一致。

`massOverride` 是每格质量，`temperatureOverride` 是开尔文温度。固体矿物一般可以先用 `100` 到 `500` kg 测试。

### 把 Feature 放进 Subworld

feature 不会自己生成，需要被某个 subworld 引用：

```yaml
biomeNoise: noise/Sandstone
temperatureRange: Room
density:
  min: 8
  max: 12
sampleBehaviour: PoissonDisk
biomes:
  - name: biomes/Sedimentary/Basic
    weight: 1
features:
  - type: features/rift/AuroraCrystalPocket
zoneType: Sandstone
```

这个 subworld 文件可以放在：

```text
worldgen/subworlds/rift/VacuumRift.yaml
```

`features/rift/AuroraCrystalPocket` 对应的就是 `worldgen/features/rift/AuroraCrystalPocket.yaml`。

### 把 Subworld 放进 World

最后，world 要引用这个 subworld：

```yaml
subworldFiles:
  - name: subworlds/sandstone/SandstoneStart
  - name: subworlds/rift/VacuumRift
    minCount: 4
  - name: subworlds/magma/Bottom

unknownCellsAllowedSubworlds:
  - tagcommand: Default
    command: Replace
    subworldNames:
      - subworlds/rift/VacuumRift
      - subworlds/sandstone/Sandstone
```

如果只写了 feature 和 subworld，但 world 没有机会选到这个 subworld，地图里还是不会出现新元素。

### 方法二：混进 Biome 地层

如果想让新元素像砂岩、铜矿、藻类那样成为普通地层的一部分，可以新增或修改 biome lookup table。官方 `worldgen/biomes/Sedimentary.yaml` 里类似这样：

```yaml
TerrainBiomeLookupTable:
  add:
    Basic:
    - content: SandStone
      bandSize: 0.2
    - content: Algae
      bandSize: 0.4
    - content: AuroraCrystal
      bandSize: 0.05
      overrides:
        massOverride: 200
        temperatureOverride: 290
    - content: Oxygen
      bandSize: 1.3
```

这条路线会让元素更广泛地进入地形。`bandSize` 别一开始写太大，`0.02` 到 `0.08` 比较适合测试稀有矿物。

### 方法三：开局模板或 POI

模板里也能直接写元素：

```yaml
- element: AuroraCrystal
  mass: 200
  temperature: 290
```

这种适合遗迹、开局基地、固定房间。缺点是它不是自然地层，而是模板固定摆放。

### 调试生成

调试时可以先用开发模式刷元素。代码里生成固体可以用预制体：

```csharp
GameObject prefab = Assets.GetPrefab(ModElements.AuroraCrystal.CreateTag());
GameUtil.KInstantiate(prefab, position, Grid.SceneLayer.Ore).SetActive(true);
```

液体和气体更多时候用模拟层：

```csharp
SimMessages.AddRemoveSubstance(
    cell,
    ModElements.AuroraCrystalGas,
    CellEventLogger.Instance.ElementEmitted,
    1f,
    300f,
    byte.MaxValue,
    0);
```

质量和温度都别乱填。气体一口气刷太多，会把局部压力和温度弄得很难判断。

世界生成测试一定要开新档。worldgen 只在生成新世界时运行，旧存档不会凭空长出新矿脉。

## 检查清单

- yaml 文件是否被复制到 Mod 输出目录。
- `elementId` 是否和 `Hash.SDBMLower()` 用的 ID 一致。
- 相变目标是否全部存在。
- `materialCategory` 和 `tags` 是否匹配用途。
- `SubstanceListHookup` 里是否能找到元素和参考物质。
- 固体是否有 `IOreConfig`，否则它可能有元素但没有可掉落实体。
- worldgen 文件路径是否和引用路径一致，比如 `features/rift/AuroraCrystalPocket`。
- 新元素是否出现在 feature、biome 或模板里，且对应 world 能选到它。
