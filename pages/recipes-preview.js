import { useState } from 'react';
import { useRouter } from 'next/router';
import { HouseholdView, RecipeForm, Shell, RecipeRow } from '../components/recipes/Household';
import { applyAction, MEALS } from '../lib/recipes/model.mjs';

// A standalone fixture for preview deployments. No session or database access.
export function getServerSideProps() {
  return process.env.VERCEL_ENV === 'preview' ? { props: {} } : { notFound: true };
}

function sample() {
  const names = ['Apricot Oat Porridge', 'Lemon Herb Grain Bowl', 'Garlic Herb Salmon',
    'Herbed Scrambled Eggs', 'Chickpea Salad Wraps', 'Creamy Sage Pasta'];
  const recipes = names.map((name, index) => ({
    id: 'sample-' + index, name, mealType: MEALS[index % 3], servings: 2,
    tags: [['Quick', 'Vegetarian'], ['Meal prep', 'Fresh'], ['High protein', 'Weeknight']][index % 3],
    ingredients: [{ name: ['Oats', 'Bulgur', 'Salmon', 'Eggs', 'Chickpeas', 'Pasta'][index],
      quantity: 150, unit: 'g', section: 'Other' }],
    steps: ['Prepare the ingredients.', 'Cook and serve.'], cooked: false, status: 'ready',
  }));
  return { revision:0, recipes, week: Object.fromEntries(recipes.slice(0,3).map(r => [r.id, { mealType:r.mealType, servings:2 }])),
    basket: { 'sample-0':2, 'sample-2':2 }, checks:{}, products:{}, jobs:[], weekCooked:{}, staples:[], activity:[] };
}

export default function SampleRecipes() {
  const router = useRouter();
  const [state, setState] = useState(sample);
  const page = router.query.page || 'week';
  const preview = (page, tag, id) => router.push({ pathname:router.pathname,
    query:{ page, ...(tag && {tag}), ...(id && {id}) } }, undefined, { shallow:true });
  const store = { state, online:true, preview, agent:false, setActor:()=>{}, logout:()=>setState(sample()),
    act:async action => {
      const updated = applyAction(structuredClone(state), action);
      updated.revision++; setState(updated);
      return true;
    } };
  const selected = state.recipes.find(recipe => recipe.id === router.query.id);
  return <div onClickCapture={event => {
    const link = event.target.closest('a');
    if (!link || link.origin !== location.origin || !link.pathname.startsWith('/recipes')) return;
    event.preventDefault();
    event.stopPropagation();
    const target = link.pathname.split('/')[2] || 'week';
    preview(target, link.searchParams.get('tag'), link.searchParams.get('id') || link.searchParams.get('edit'));
  }}>
    {page === 'add' ? <Shell page="add" store={store}><h1>Add recipe</h1><RecipeForm store={store} recipe={selected} /></Shell>
      : page === 'view' && selected ? <Shell page="recipe" store={store}><RecipeRow expanded store={store} recipe={selected} /></Shell>
      : <HouseholdView store={store} page={page} />}
  </div>;
}
