using System.Collections.Generic;
using UnityEngine;

namespace ONITutorial.ItemAndFood
{
    public sealed class ItemConfig : IEntityConfig
    {
        public const string ID = "ONITutorialItem";

        public GameObject CreatePrefab()
        {
            GameObject go = EntityTemplates.CreateLooseEntity(
                ID,
                global::ONITutorial.ItemAndFood.STRINGS.ITEM.NAME,
                global::ONITutorial.ItemAndFood.STRINGS.ITEM.DESC,
                5f,
                true,
                Assets.GetAnim("squirrel_kanim"),
                "object",
                Grid.SceneLayer.Front,
                EntityTemplates.CollisionShape.RECTANGLE,
                0.6f,
                0.6f,
                true,
                0,
                SimHashes.Creature,
                new List<Tag> { GameTags.IndustrialIngredient });

            return go;
        }

        public void OnPrefabInit(GameObject inst) { }
        public void OnSpawn(GameObject inst) { }

        public string[] GetDlcIds() => DlcManager.RELEASED_VERSIONS.ToArray();
    }
}
