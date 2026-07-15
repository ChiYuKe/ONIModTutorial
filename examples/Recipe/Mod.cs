using System.Collections.Generic;
using HarmonyLib;
using KMod;
using UnityEngine;

namespace ONITutorial.Recipe
{
    public sealed class Mod : UserMod2
    {
        public override void OnLoad(Harmony harmony)
        {
            base.OnLoad(harmony);
            Debug.Log("[ONITutorial.Recipe] Loaded");
        }

        [HarmonyPatch(typeof(CookingStationConfig), "ConfigureRecipes")]
        private static class ConfigureRecipesPatch
        {
            private static void Postfix()
            {
                ComplexRecipe.RecipeElement[] ingredients =
                {
                    new ComplexRecipe.RecipeElement(TagManager.Create("RawEgg"), 1f)
                };
                ComplexRecipe.RecipeElement[] results =
                {
                    new ComplexRecipe.RecipeElement(
                        TagManager.Create("CookedEgg"),
                        1f,
                        ComplexRecipe.RecipeElement.TemperatureOperation.Heated,
                        false)
                };

                string recipeId = ComplexRecipeManager.MakeRecipeID(
                    "CookingStation", ingredients, results);

                new ComplexRecipe(recipeId, ingredients, results)
                {
                    time = 20f,
                    description = "A recipe registered by the tutorial example.",
                    nameDisplay = ComplexRecipe.RecipeNameDisplay.Result,
                    fabricators = new List<Tag> { TagManager.Create("CookingStation") },
                    sortOrder = 50
                };
            }
        }
    }
}
