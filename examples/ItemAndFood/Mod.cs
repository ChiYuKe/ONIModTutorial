using System.IO;
using System.Reflection;
using HarmonyLib;
using KMod;
using UnityEngine;

namespace ONITutorial.ItemAndFood
{
    public sealed class Mod : UserMod2
    {
        public override void OnLoad(Harmony harmony)
        {
            base.OnLoad(harmony);
            Debug.Log("[ONITutorial.ItemAndFood] Loaded");
        }

        [HarmonyPatch(typeof(Db), nameof(Db.Initialize))]
        private static class DbInitializePatch
        {
            private static void Postfix()
            {
                Debug.Log("[ONITutorial.ItemAndFood] Db initialized");
            }
        }

        [HarmonyPatch(typeof(global::Localization), nameof(global::Localization.Initialize))]
        private static class LocalizationInitializePatch
        {
            private static void Postfix()
            {
                global::Localization.RegisterForTranslation(typeof(STRINGS));
                LocString.CreateLocStringKeys(typeof(STRINGS), null);

                string modDirectory = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
                string localeCode = global::Localization.GetLocale()?.Code ?? "en";
                string poFile = Path.Combine(modDirectory, "translations", localeCode + ".po");
                if (File.Exists(poFile))
                    global::Localization.OverloadStrings(global::Localization.LoadStringsFile(poFile, false));
            }
        }
    }
}
