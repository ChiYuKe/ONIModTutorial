using HarmonyLib;
using KMod;
using UnityEngine;

namespace ONITutorial.Building
{
    public sealed class Mod : UserMod2
    {
        public override void OnLoad(Harmony harmony)
        {
            base.OnLoad(harmony);
            Debug.Log("[ONITutorial.Building] Loaded");
        }

        [HarmonyPatch(typeof(GeneratedBuildings), nameof(GeneratedBuildings.LoadGeneratedBuildings))]
        private static class GeneratedBuildingsPatch
        {
            private static void Prefix()
            {
                BuildingConfigManager.Instance.RegisterBuilding(new BuildingConfig());
                ModUtil.AddBuildingToPlanScreen("Base", BuildingConfig.ID);
            }
        }

        [HarmonyPatch(typeof(Db), nameof(Db.Initialize))]
        private static class DbInitializePatch
        {
            private static void Postfix()
            {
                Db.Get().Techs.Get("BasicRefinement").unlockedItemIDs.Add(BuildingConfig.ID);
            }
        }
    }
}
