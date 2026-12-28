import audit from '../data/allergen-audit.json';
import { assessAllergens } from './allergens.mjs';
import { ingredients, type Recipe } from './recipes';
export const allergyFor = (recipe: Recipe) => assessAllergens(recipe.id, ingredients(recipe).flatMap(group => group.items), audit);
