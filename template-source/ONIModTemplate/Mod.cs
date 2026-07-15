using HarmonyLib;
using KMod;
using UnityEngine;

namespace $safeprojectname$
{
    public sealed class Mod : UserMod2
    {
        public override void OnLoad(Harmony harmony)
        {
            base.OnLoad(harmony);
            Debug.Log("[$safeprojectname$] Loaded");
        }

        [HarmonyPatch(typeof(Db), nameof(Db.Initialize))]
        private static class DbInitializePatch
        {
            private static void Postfix()
            {
                Debug.Log("[$safeprojectname$] Db initialized");
            }
        }
    }
}
