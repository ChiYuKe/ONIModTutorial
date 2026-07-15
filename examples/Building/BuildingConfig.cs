using TUNING;
using UnityEngine;

namespace ONITutorial.Building
{
    public sealed class BuildingConfig : IBuildingConfig
    {
        public const string ID = "ONITutorialBuilding";

        public override BuildingDef CreateBuildingDef()
        {
            BuildingDef def = BuildingTemplates.CreateBuildingDef(
                ID,
                1,
                1,
                "battery_kanim",
                30,
                60f,
                BUILDINGS.CONSTRUCTION_MASS_KG.TIER1,
                MATERIALS.REFINED_METALS,
                1600f,
                BuildLocationRule.OnFloor,
                DECOR.BONUS.TIER0,
                NOISE_POLLUTION.NONE,
                0.8f);

            def.Floodable = false;
            def.Entombable = true;
            def.Overheatable = false;
            def.AudioCategory = "Metal";
            def.DefaultAnimState = "off";
            def.ObjectLayer = ObjectLayer.Building;
            def.RequiresPowerInput = true;
            def.EnergyConsumptionWhenActive = 10f;
            def.SelfHeatKilowattsWhenActive = 0.1f;

            return def;
        }

        public override void ConfigureBuildingTemplate(GameObject go, Tag prefabTag)
        {
            go.AddOrGet<Operational>();
            Storage storage = go.AddOrGet<Storage>();
            storage.capacityKg = 100f;
            storage.storageFilters = STORAGEFILTERS.NOT_EDIBLE_SOLIDS;
            storage.showCapacityStatusItem = true;
            storage.showCapacityAsMainStatus = true;
            go.AddOrGet<EnergyConsumer>();
        }

        public override void DoPostConfigureComplete(GameObject go)
        {
        }

        public override void DoPostConfigurePreview(BuildingDef def, GameObject go)
        {
        }

        public override void DoPostConfigureUnderConstruction(GameObject go)
        {
        }

        public override void ConfigurePost(BuildingDef def)
        {
        }

        public override string[] GetRequiredDlcIds() => new string[0];
        public override string[] GetForbiddenDlcIds() => new string[0];
        public override bool ForbidFromLoading() => false;
    }
}
