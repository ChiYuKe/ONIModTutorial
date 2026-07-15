using System.Collections.Generic;
using UnityEngine;

namespace ONITutorial.ItemAndFood
{
    public sealed class FoodConfig : IEntityConfig
    {
        public const string ID = "ONITutorialFood";

        public GameObject CreatePrefab()
        {
            GameObject go = EntityTemplates.CreateLooseEntity(
                ID,
                global::ONITutorial.ItemAndFood.STRINGS.FOOD.NAME,
                global::ONITutorial.ItemAndFood.STRINGS.FOOD.DESC,
                1f,
                false,
                Assets.GetAnim("squirrel_kanim"),
                "object",
                Grid.SceneLayer.Front,
                EntityTemplates.CollisionShape.RECTANGLE,
                0.8f,
                0.5f,
                true,
                0,
                SimHashes.Creature,
                new List<Tag>());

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

        public void OnPrefabInit(GameObject inst) { }
        public void OnSpawn(GameObject inst) { }

        public string[] GetDlcIds() => DlcManager.RELEASED_VERSIONS.ToArray();
    }
}
