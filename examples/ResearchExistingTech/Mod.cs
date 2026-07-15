using HarmonyLib;
using KMod;
using UnityEngine;

namespace ONITutorial.ResearchExistingTech
{
    public sealed class Mod : UserMod2
    {
        public const string UnlockId = "ONITutorialResearchUnlock";

        public override void OnLoad(Harmony harmony)
        {
            base.OnLoad(harmony);
            Debug.Log("[ONITutorial.ResearchExistingTech] Loaded");
        }

        [HarmonyPatch(typeof(Db), nameof(Db.Initialize))]
        private static class DbInitializePatch
        {
            private static void Postfix()
            {
                Tech tech = Db.Get().Techs.TryGet("BasicRefinement");
                if (tech != null && !tech.unlockedItemIDs.Contains(UnlockId))
                    tech.unlockedItemIDs.Add(UnlockId);
            }
        }
    }
}
