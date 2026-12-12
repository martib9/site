// The model can rank saved recipes only. No generated recipe content is persisted.
export function candidates(state, replace) {
  return state.recipes.filter(r => replace || !Object.hasOwn(state.week, r.id));
}

export function shortlist(recipes, fridge, pantry) {
  const tokens = value => String(value).toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const cold = new Set(tokens(fridge)), dry = new Set(tokens(pantry));
  return recipes.map(r => {
    const ingredients = (r.ingredients || []).map(i => String(i.name).slice(0,80));
    const matches = ingredients.filter(name => tokens(name).some(t => cold.has(t) || dry.has(t)));
    const score = matches.length + matches.filter(name => tokens(name).some(t => cold.has(t))).length;
    return {id:r.id, name:r.name.slice(0,140), meal:r.mealType, ingredients:ingredients.slice(0,24), matches, score};
  }).sort((a,b) => b.score-a.score).slice(0,100);
}

export function validatePicks(rows, pool, count) {
  if (!Array.isArray(rows) || rows.length !== count || new Set(rows.map(r => r.index)).size !== count)
    throw Error('Invalid number of recipes');
  return rows.map(({index,reason}) => {
    if (!Number.isInteger(index) || !pool[index] || typeof reason !== 'string') throw Error('Invalid suggestion');
    return {id:pool[index].id, reason:reason.trim().slice(0,180)};
  });
}
