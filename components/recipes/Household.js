import RecipeBoot, { useRecipeBoot } from './RecipeBoot';
import useRecipeInstall from './PwaControls';
import { GlassTabs } from './liquid-glass/glass-tabs';
import { GlassActionButton } from './liquid-glass/glass-action-button';
import { GlassMenu, GlassMenuTrigger, GlassMenuContent, GlassMenuLabel, GlassMenuItem,
  GlassMenuGroup, GlassMenuSeparator, GlassMenuRadioGroup, GlassMenuRadioItem } from './liquid-glass/glass-menu';
import { Button, Check, Confirm } from './RecipeControls';
import { RECIPE_TABS, tabDestination } from '../../lib/recipes/navigation.mjs';
import GlassSelect from './GlassSelect';
import GlassSurface, { MealPane, RecipeIcon } from './GlassSurface';
import useRecipeTheme from './ThemeToggle';
import { WeekActions, Staples } from './ExperienceControls';
import { portions, scaledIngredients, recipePath, recipeStatus } from '../../lib/recipes/experience.mjs';
import Head from "next/head";
import TelegramCompanion from "./TelegramCompanion";
import Link from "next/link";
import { Children, useState, useEffect } from "react";
import { useRouter } from "next/router";
import { groceryTerm, alphamegaSearchUrl } from "../../lib/recipes/grocery-search.mjs";
import { MEALS, basketItems, tags, webUrl, isNewRecipe } from "../../lib/recipes/model.mjs";
import { useHousehold } from "./useHousehold";
const title = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const source = (url) => {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return "Source link not added";
  }
};
const amount = (i) =>
  `${i.quantity || ""} ${i.unit || ""} ${i.name}${i.uncertain ? " · amount needs checking" : ""}`.trim();

export function Shell({ children, page, store }) {
  const navigation = useRouter();
  const [theme, changeTheme] = useRecipeTheme();
  const { installed, install, offline } = useRecipeInstall(!store.preview);
  const items = Children.toArray(children);
  const filters = items.find(child => child.props?.className === 'recipe-filters');
  const content = items.filter(child => child !== filters);
  return (
    <div className={`recipes-app recipes-glass-layout ${filters ? "has-recipe-search" : ""} ${page === "week" ? "recipes-week" : ""}`}>
      <Head>
        <title>{`${({week:'This week',box:'All recipes',basket:'Basket',recipe:'Recipe',add:'Add recipe'})[page]||'Recipes'} · Recipes`}</title>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Recipes" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cal+Sans&family=Geist:wght@300;400;500;600&display=swap" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#fbfbfc" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#08090a" />
        <meta name="robots" content="noindex,nofollow" />
        <link rel="manifest" href="/recipes/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/recipes/icon-192.png" />
      </Head>
      <header className="recipes-header">
        <Link href="/recipes" className="recipes-brand">
          <RecipeIcon name="brand" /> Recipe Box
        </Link>
        <div className="recipes-actions">
          <GlassMenu>
            <GlassMenuTrigger className="rb-settings" aria-label="Appearance and account settings">
              <RecipeIcon name="settings" />
            </GlassMenuTrigger>
            <GlassMenuContent className="rb-menu" align="end">
              <GlassMenuGroup>
                <GlassMenuLabel>Appearance</GlassMenuLabel>
                <GlassMenuRadioGroup value={theme} onValueChange={changeTheme}>
                  <GlassMenuRadioItem value="system">Device theme</GlassMenuRadioItem>
                  <GlassMenuRadioItem value="light">Light</GlassMenuRadioItem>
                  <GlassMenuRadioItem value="dark">Dark</GlassMenuRadioItem>
                </GlassMenuRadioGroup>
              </GlassMenuGroup>
              <GlassMenuSeparator />
              {install ? <GlassMenuItem onSelect={install}>Install Recipe Box</GlassMenuItem>
                : <p className="rb-install">{installed ? "Installed as an app" : "Install via Share → Add to Home Screen on iOS, or Install app in your browser menu."}</p>}
              <p className="rb-install">{offline ? "Ready for offline use" : "Offline pages prepare while connected"}</p>
              <GlassMenuSeparator />
              <GlassMenuItem onSelect={store.logout}>{store.preview ? 'Reset sample data' : 'Sign out'}</GlassMenuItem>
            </GlassMenuContent>
          </GlassMenu>
          <GlassActionButton className="primary rb-action" material="tinted" size="sm"
            onAction={() => store.preview ? store.preview('add') : navigation.push('/recipes/add')} resetAfter={900}>Add recipe</GlassActionButton>
        </div>
      </header>
      {filters}
      <main key={page} className="recipes-main recipe-tab-enter">
        {store.pending > 0 || !store.online ? (
          <p className="notice" role="status">
            {store.online ? "Syncing" : "Offline"} · {store.pending} changes
            waiting to sync. <Button onClick={store.sync}>Retry sync</Button>
          </p>
        ) : null}
        {store.error && (
          <p className="notice error" role="alert">
            {store.error}
          </p>
        )}
        {store.legacy && (
          <div className="notice">
            Saved changes were found on this device.{" "}
            <Button onClick={store.migrate}>
              Import existing recipes and plan
            </Button>
          </div>
        )}
        {store.saving>0&&<p className="notice" role="status">Saving {store.saving} change{store.saving===1?'':'s'}…</p>}
        {store.undoId&&<div className="notice" role="status">Change saved. <Button onClick={()=>store.act({type:'undo',undoId:store.undoId})}>Undo last change</Button><span className="muted"> · available for 5 minutes</span></div>}
        {content}
        <details className="activity"><summary>Household activity & display name</summary><label>Your name on this device<input value={store.actor||''} maxLength={40} onChange={e=>store.setActor(e.target.value)} placeholder="Optional name"/></label><p className="muted">A display label, not a separate sign-in. Updates refresh every few seconds.</p>{store.state?.activity?.slice().reverse().slice(0,10).map(a=><p key={a.id}>{a.actor} · {a.label} <small>{new Date(a.at).toLocaleString()}</small></p>)}</details>
        {!store.preview && <TelegramCompanion />}
        {store.state?.jobs?.length > 0 && (
          <details className="activity">
            <summary>Agent activity</summary>
            {[...store.state.jobs]
              .reverse()
              .slice(0, 5)
              .map((j) => (
                <p key={j.id}>
                  <strong>
                    {j.kind === "match" ? "Shopping matches" : j.kind === "capture" ? "Source screenshot" : "Recipe import"}{" "}
                    · {j.status}
                  </strong>
                  <br />
                  {j.message || "Working in the background…"}
                  {(j.status === "failed" ||
                    (j.status === "running" &&
                      Date.now() - j.started > 240000)) && (
                    <Button onClick={() => store.job({ retryId: j.id })}>
                      Retry
                    </Button>
                  )}
                </p>
              ))}
          </details>
        )}
      </main>
      <GlassSurface as="nav" className="recipes-nav" aria-label="Recipe navigation">
        <GlassTabs className="recipe-tabs" size="lg" highlightClassName="rb-highlight"
          value={['week', 'box', 'basket'].includes(page) ? page : null}
          options={[
            { value: 'week', label: 'This week', icon: <RecipeIcon name="week" /> },
            { value: 'box', label: 'Recipes', icon: <RecipeIcon name="box" /> },
            { value: 'basket', label: 'Basket', icon: <RecipeIcon name="basket" /> },
          ]}
          onValueChange={id => {
            if (store.preview) return store.preview(id);
            const target = tabDestination(navigation, id);
            if (RECIPE_TABS[navigation.pathname]) navigation.push(target.url, target.as, { shallow: true, scroll: false });
            else navigation.push(target.as);
          }} />
      </GlassSurface>
    </div>
  );
}
export function RecipeRow({ recipe: r, store, weekly = false, expanded = false }) {
  const [servings, setServings] = useState(
      store.state.basket[r.id] || store.state.week[r.id]?.servings || 2,
    ),
    [caption, setCaption] = useState("");
  const planned = Boolean(store.state.week[r.id]),
    inBasket = Boolean(store.state.basket[r.id]);
  return (
    <article className="recipe-row">
      <div className="recipe-row-top">
        <Check
          aria-label={`${weekly ? "Made this week" : "Cooked before"}: ${r.name}`}
          checked={weekly ? Boolean(store.state.weekCooked[r.id]) : r.cooked}
          onChange={(e) =>
            store.act({
              type: weekly ? "weekCooked" : "cooked",
              recipeId: r.id,
              value: e.target.checked,
            })
          }
        />
        <div className="recipe-row-body">
          <h3 className="recipe-title"><Link href={recipePath(r.id)}>{r.name}</Link></h3>
          <p className={`recipe-status status-${recipeStatus(r,store.state).replaceAll(' ','-').toLowerCase()}`}>{recipeStatus(r,store.state)}{r.importMessage&&recipeStatus(r,store.state)==='Needs ingredients'?` · ${r.importMessage}`:''}</p>
          <details open={expanded||undefined}>
            <summary>
              <span>Ingredients & details</span>
              {isNewRecipe(r, store.state) && <span className="recipe-new">NEW</span>}
            </summary>
            <div className="recipe-details">
              {r.url ? <a href={r.url} target="_blank" rel="noreferrer">
                Original source · {source(r.url)}
              </a> : <p className="muted">Add a source link or paste the recipe text to import ingredients.</p>}
              <p>
                {r.status === "review"
                  ? "Imported · please review"
                  : r.status === "needs-input"
                    ? "Needs your input"
                    : r.ingredients.length
                      ? "Recipe details"
                      : "Saved link · ingredients not imported"}
              </p>
              {r.importMessage && <p className="muted">{r.importMessage}</p>}
              {r.ingredients.length > 0 ? (
                <>
                  <h3>
                    Ingredients{" "}
                    <span className="muted">· {servings} servings (original: {r.servings})</span>
                  </h3>
                  <ul>
                    {scaledIngredients(r,servings).map((i, n) => (
                      <li key={n}>
                        {amount(i)}
                        {i.quantity == null ? " · quantity not specified" : ""}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="muted">
                  Import this recipe or add ingredients manually.
                </p>
              )}
              {r.steps.length > 0 && (
                <>
                  <h3>Method</h3>
                  <ol>
                    {r.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </>
              )}
              {r.notes && <p>{r.notes}</p>}
              {r.sources?.length > 0 && (
                <details>
                  <summary>Import sources</summary>
                  {r.sources.map((u) => (
                    <p key={u}>
                      <a href={u} target="_blank" rel="noreferrer">
                        {source(u)}
                      </a>
                    </p>
                  ))}
                </details>
              )}
              <div className="recipes-actions wrap">
                <Link href={`${recipePath(r.id)}&cook=1`}>Start cooking</Link>
                {r.status==='review'&&<Button onClick={()=>store.act({type:'review',recipeId:r.id})}>Reviewed · looks right</Button>}
                <label className="servings">
                  Servings{" "}
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={servings}
                    onChange={(e) => setServings(portions(e.target.value))}
                  />
                </label>
                <Button
                  onClick={() =>
                    store.act({
                      type: "basket",
                      recipeId: r.id,
                      value: !inBasket,
                      servings,
                    })
                  }
                  disabled={!r.ingredients.length}
                >
                  {inBasket ? "Remove from basket" : "Add to basket"}
                </Button>
                {planned&&<Button onClick={()=>store.act({type:"plan",recipeId:r.id,value:true,servings,mealType:store.state.week[r.id].mealType})}>Update planned portions</Button>}
                {inBasket && (
                  <Button
                    onClick={() =>
                      store.act({
                        type: "basket",
                        recipeId: r.id,
                        value: true,
                        servings,
                      })
                    }
                  >
                    Update basket servings
                  </Button>
                )}
                <Link href={`/recipes/add?edit=${encodeURIComponent(r.id)}`}>
                  Edit recipe
                </Link>
              </div>
              <details className="import-options">
                <summary>Import ingredients with the agent</summary>
                <label>
                  Caption or recipe text{" "}
                  <textarea
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    maxLength={20000}
                    placeholder="Optional. Paste the caption if the source cannot be read."
                  />
                </label>
                <p className="muted">
                  The agent reads accessible source text. For video-only
                  recipes, paste the ingredients and instructions.
                </p>
                <Button
                  disabled={!store.agent || !store.online || (!r.url && !caption.trim())}
                  onClick={() =>
                    store.job({ kind: "import", recipeId: r.id, caption })
                  }
                >
                  {store.agent ? "Import recipe" : "Agent connection pending"}
                </Button>
              </details>
              <Confirm className="danger quiet" title={`Delete ${r.name}?`}
                description="This removes the recipe from the shared collection."
                onConfirm={() => store.act({ type: "delete", recipeId: r.id })}>
                Delete recipe
              </Confirm>
            </div>
          </details>
          {r.url&&<a className="recipe-source" href={r.url} target="_blank" rel="noreferrer">{source(r.url)} ↗</a>}
          <div className="recipe-tags">
            {r.tags.map((t) => (
              <Link key={t} href={{ pathname: "/recipes/box", query: { tag: t } }} className="recipe-tag" aria-label={`Show recipes tagged ${t}`}>{t}</Link>
            ))}
          </div>
        </div>
        <Button
          className={weekly ? "quiet rb-remove" : planned ? "quiet" : "primary"}
          aria-label={weekly ? `Remove ${r.name} from this week` : undefined}
          title={weekly ? "Remove from this week" : undefined}
          onClick={() =>
            store.act({
              type: "plan",
              recipeId: r.id,
              value: !planned,
              servings,
            })
          }
        >
          {weekly ? <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 4l8 8m0-8-8 8" /></svg> : planned ? "Planned" : "Plan"}
        </Button>
      </div>
    </article>
  );
}
export default function Household({ page }) {
  const assetsReady = useRecipeBoot();
  const store = useHousehold();
  return <HouseholdView page={page} store={store} assetsReady={assetsReady} />;
}

export function HouseholdView({ page, store, assetsReady = true }) {
  const router = useRouter();
  const [query, setQuery] = useState(""),
    [meal, setMeal] = useState(""),
    [cooked, setCooked] = useState(""),
    [attention,setAttention] = useState("");
  const tag = typeof router.query.tag === 'string' ? router.query.tag : '';
  const setTag = value => { if (store.preview) return store.preview('box', value); const target = tabDestination(router, 'box', value ? { tag: value } : {}); return router.push(target.url, target.as, { shallow: true, scroll: false }); };
  useEffect(()=>{setQuery('');setMeal('');setCooked('');setAttention(router.query.attention==='attention'?'attention':'');},[tag]);
  const { state } = store;
  if (!state || !assetsReady)
    return <Shell page={page} store={store}><RecipeBoot error={store.error} retry={store.sync} /></Shell>;
  if (page === "basket")
    return (
      <Shell page={page} store={store}>
        <Basket store={store} />
      </Shell>
    );
  const filtered = state.recipes.filter(
    (r) =>
      (!attention || (attention==="attention" ? recipeStatus(r,state)!=="Ready" : recipeStatus(r,state)===attention)) &&
      (!meal || r.mealType === meal) &&
      (!tag || r.tags.includes(tag)) &&
      (!cooked || (cooked === "yes") === r.cooked) &&
      `${r.name} ${r.tags.join(" ")} ${r.ingredients.map((i) => i.name).join(" ")}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const allTags = [...new Set(state.recipes.flatMap((r) => r.tags))].sort();
  return (
    <Shell page={page} store={store}>
      <div className="page-heading">
        <h1>{page === "week" ? "This week" : "All recipes"}</h1>
        <span className="muted">
          {page === "week"
            ? Object.keys(state.week).length
            : `${filtered.length} of ${state.recipes.length}`}{" "}
          recipes
        </span>
        {page === 'week' && <WeekActions store={store} />}
      </div>
      {page==='box'&&<div className="attention-controls"><Button className={attention==='attention'?'primary':''} onClick={()=>{setAttention(attention?'':'attention');setQuery('');setMeal('');setCooked('');if(tag && store.preview) store.preview('box'); else if(tag)router.push({pathname:'/recipes/box',query:{attention:attention?'':'attention'}},undefined,{shallow:true});}}>Needs attention · {state.recipes.filter(r=>recipeStatus(r,state)!=='Ready').length}</Button><GlassSelect aria-label="Import status" value={attention} onChange={e=>setAttention(e.target.value)}><option value="">All import states</option><option value="attention">Needs attention</option>{['Importing','Review','Needs ingredients','Ready'].map(v=><option key={v}>{v}</option>)}</GlassSelect></div>}
      {page === "box" ? (
        <GlassSurface className="recipe-filters">
          <label className="search-label">
            <span className="sr-only">Search recipes</span>
            <input
              type="search"
              placeholder="Search recipes, ingredients, tags…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="filter-selects">
            <GlassSelect
              aria-label="Meal type"
              value={meal}
              onChange={(e) => setMeal(e.target.value)}
            >
              <option value="">All meals</option>
              {MEALS.map((m) => (
                <option key={m} value={m}>
                  {title(m)}
                </option>
              ))}
            </GlassSelect>
            <GlassSelect
              aria-label="Tag"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
            >
              <option value="">All tags</option>
              {allTags.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </GlassSelect>
            <GlassSelect
              aria-label="Cooked status"
              value={cooked}
              onChange={(e) => setCooked(e.target.value)}
            >
              <option value="">All recipes</option>
              <option value="yes">Cooked</option>
              <option value="no">Not cooked</option>
            </GlassSelect>
          </div>
        </GlassSurface>
      ) : null}
      <div className={page === "week" ? "week-columns" : "meal-list"}>
      {MEALS.filter((m) => !meal || meal === m).map((m) => {
        const list =
          page === "week"
            ? state.recipes.filter((r) => state.week[r.id]?.mealType === m)
            : filtered.filter((r) => r.mealType === m);
        return (
          <MealPane key={m} weekly={page === "week"}>
            <h2>
              <RecipeIcon name={m} />{title(m)} <span>{list.length} {list.length === 1 ? "recipe" : "recipes"}</span>
            </h2>
            {list.length ? (
              list.map((r) => (
                <RecipeRow
                  key={r.id}
                  recipe={r}
                  store={store}
                  weekly={page === "week"}
                />
              ))
            ) : (
              <p className="empty">
                {page === "week" ? (
                  <>
                    Nothing planned yet.{" "}
                    <Link href={`/recipes/box`}>Browse recipes</Link>
                  </>
                ) : (
                  "No recipes match these filters."
                )}
              </p>
            )}
          </MealPane>
        );
      })}
      </div>
    </Shell>
  );
}
function Basket({ store }) {
  const items = basketItems(store.state),
    groups = ["Produce", "Dairy & eggs", "Meat & fish", "Pantry", "Other"];
  return (
    <>
      <div className="page-heading">
        <h1>Basket</h1>
        <span className="muted">{items.length} ingredients</span>
      </div>
      <div className="recipes-actions wrap">
        <Button
          className="primary"
          disabled={!items.length || !store.agent}
          onClick={() => store.job({ kind: "match" })}
        >
          Find Alphamega products
        </Button>
        <Button
          onClick={() =>
            navigator.clipboard
              .writeText(
                items
                  .filter((i) => !i.have && !i.bought)
                  .map(amount)
                  .join("\n"),
              )
              .catch(() =>
                window.alert(
                  "Clipboard unavailable. Select and copy the list.",
                ),
              )
          }
        >
          Copy list
        </Button>
        <Confirm disabled={!Object.keys(store.state.basket).length}
          title="Clear the shared basket for both of you?"
          description="Recipes and this week’s plan will stay saved."
          onConfirm={() => store.act({ type: "clearBasket" })}>Clear basket</Confirm>
      </div>
      <Staples store={store}/>
      <p className="muted">
        Combined across your selected recipes. Check what you already have
        before shopping.
      </p>
      {!store.agent && (
        <p className="notice">
          Product matching will be available after the agent is connected.
          Manual Alphamega search works now.
        </p>
      )}
      {!items.length && (
        <p className="empty">
          Your basket is empty. Open a recipe’s ingredients and choose Add to
          basket.
        </p>
      )}
      {groups.map((group) => {
        const list = items.filter((i) => i.section === group);
        return (
          list.length > 0 && (
            <section className="meal-section" key={group}>
              <h2>
                {group} <span>{list.length}</span>
              </h2>
              {list.map((i) => (
                <div
                  className={`basket-row ${i.have || i.bought ? "checked" : ""}`}
                  key={i.key}
                >
                  <Check label={amount(i)}
                      checked={Boolean(i.bought)}
                      onChange={(e) =>
                        store.act({
                          type: "check",
                          key: i.key,
                          field: "bought",
                          value: e.target.checked,
                        })
                      }
                    />
                  <div className="basket-detail">
                    <small>{i.recipes.join(" · ")}</small>
                    <Check label="Already have"
                        checked={Boolean(i.have)}
                        onChange={(e) =>
                          store.act({
                            type: "check",
                            key: i.key,
                            field: "have",
                            value: e.target.checked,
                          })
                        }
                      />
                    {i.product?.url ? (
                      <>
                        <a
                          href={i.product.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {i.product.name} {i.product.pack} ↗
                        </a>
                        <small>
                          {i.product.status === "alternative"
                            ? i.product.accepted
                              ? "Alternative accepted"
                              : "Alternative · review before buying"
                            : "Product match"}{" "}
                          · checked{" "}
                          {new Date(i.product.checkedAt).toLocaleDateString(
                            "en-GB",
                          )}
                        </small>
                        {i.product.reason && <small>{i.product.reason}</small>}
                        {i.product.status === "alternative" &&
                          !i.product.accepted && (
                            <Button
                              onClick={() =>
                                store.act({
                                  type: "accept",
                                  key: i.key,
                                  value: true,
                                })
                              }
                            >
                              Accept alternative
                            </Button>
                          )}
                      </>
                    ) : (
                      <>
                        <small>
                          {i.product ? "Not found" : "Not matched yet"}
                        </small>
                        <GrocerySearch name={i.name} />
                      </>
                    )}
                  </div>
                </div>
              ))}
            </section>
          )
        );
      })}
      {Object.keys(store.state.basket).length > 0 && (
        <details className="activity">
          <summary>Recipes in this basket</summary>
          {Object.entries(store.state.basket).map(([id, n]) => (
            <p key={id}>
              {store.state.recipes.find((r) => r.id === id)?.name} · {n}{" "}
              servings{" "}
              <Button
                onClick={() =>
                  store.act({ type: "basket", recipeId: id, value: false })
                }
              >
                Remove
              </Button>
            </p>
          ))}
        </details>
      )}
    </>
  );
}
function GrocerySearch({ name }) {
  const [term, setTerm] = useState(() => groceryTerm(name));
  return <div className="grocery-search">
    <label>Search product
      <input aria-label={`Search product for ${name}`} value={term} onChange={e=>setTerm(e.target.value)} />
    </label>
    {term.trim() && <a href={alphamegaSearchUrl(term)} target="_blank" rel="noreferrer">Search Alphamega ↗</a>}
  </div>;
}
export function AddRecipe({ editId }) {
  const store = useHousehold();
  const recipe = store.state?.recipes.find((r) => r.id === editId);
  return (
    <Shell page="add" store={store}>
      <h1>{editId ? "Edit recipe" : "Add recipe"}</h1>
      {editId && !store.state ? (
        <p>Loading…</p>
      ) : editId && !recipe ? (
        <p>Recipe not found.</p>
      ) : (
        <RecipeForm key={recipe?.id || "new"} recipe={recipe} store={store} />
      )}
    </Shell>
  );
}
function RecipeForm({ recipe, store }) {
  const [name, setName] = useState(
      recipe?.name === "Untitled recipe" ? "" : recipe?.name || "",
    ),
    [url, setUrl] = useState(recipe?.url || ""),
    [meal, setMeal] = useState(recipe?.mealType || ""),
    [tagText, setTags] = useState(recipe?.tags.join(", ") || ""),
    [caption, setCaption] = useState(""),
    [servings, setServings] = useState(recipe?.servings || 2),
    [rows, setRows] = useState(recipe?.ingredients || []),
    [steps, setSteps] = useState(recipe?.steps.join("\n") || ""),
    [notes, setNotes] = useState(recipe?.notes || ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [manual,setManual] = useState(Boolean(recipe));
  const save = async () => {
    if (busy || !store.online || !store.state) return false;
    if (url.trim() && !webUrl(url)) {
      setError("Enter a valid recipe link.");
      return;
    }
    if (!url.trim() && !name.trim() && !caption.trim()) {
      setError("Enter a name for a recipe without a link.");
      return;
    }
    setBusy(true);
    const id = recipe?.id || crypto.randomUUID();
    const saved = await store.act({
      type: "save",
      revision: recipe?.revision,
      caption,
      categorize: !meal,
      recipe: {
        ...recipe,
        id,
        name:name || (!url && caption ? "Untitled recipe" : ""),
        url,
        mealType: meal,
        tags: tags(tagText),
        servings,
        ingredients: rows,
        steps: steps.split("\n").filter(Boolean),
        notes,
        status: rows.length ? "ready" : "saved",
      },
    });
    if (saved) {
      if (store.preview) store.preview('box');
      else window.location.assign(recipePath(id));
    }
    setBusy(false);
    return saved;
  };
  return (
    <form className="recipe-form" onSubmit={event => { event.preventDefault(); event.currentTarget.querySelector('.rb-action').click(); }}>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <label>
        Link <span className="muted">(optional)</span>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
          maxLength={2000}
        />
      </label>
      {!recipe&&<Button type="button" className="quiet" onClick={()=>setManual(!manual)}>{manual?'Hide optional details':'Add text or enter details manually'}</Button>}
      <div hidden={!manual}>
      <label>
        Name <span className="muted">(optional)</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="The agent can fill this in"
          maxLength={200}
        />
      </label>
      <div className="rb-meal-field">
        Meal type
        <GlassSelect aria-label="Meal type" value={meal} onChange={(e) => setMeal(e.target.value)}>
          <option value="">Choose automatically</option>
          {MEALS.map((m) => (
            <option key={m} value={m}>
              {title(m)}
            </option>
          ))}
        </GlassSelect>
      </div>
      <label>
        Tags <span className="muted">(optional)</span>
        <input
          value={tagText}
          onChange={(e) => setTags(e.target.value)}
          placeholder="quick, vegetarian, pasta"
          maxLength={800}
        />
      </label>
      <label>
        Caption or recipe text <span className="muted">(optional)</span>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={20000}
          placeholder="Paste the caption if the post is private or video-only."
        />
      </label>
      <details open={Boolean(recipe)}>
        <summary>Ingredients, method & notes</summary>
        <label>
          Original recipe servings
          <input
            type="number"
            min="1"
            max="100"
            value={servings}
            onChange={(e) => setServings(portions(e.target.value))}
          />
        </label>
        {rows.map((r, i) => (
          <div className="ingredient-editor" key={i}>
            <input
              aria-label={`Ingredient ${i + 1}`}
              placeholder="Ingredient"
              value={r.name}
              onChange={(e) =>
                setRows(
                  rows.map((x, n) =>
                    n === i ? { ...x, name: e.target.value } : x,
                  ),
                )
              }
            />
            <input
              aria-label={`Amount ${i + 1}`}
              placeholder="Amount"
              type="number"
              min="0"
              step="any"
              value={r.quantity ?? ""}
              onChange={(e) =>
                setRows(
                  rows.map((x, n) =>
                    n === i ? { ...x, quantity: e.target.value || null } : x,
                  ),
                )
              }
            />
            <input
              aria-label={`Unit ${i + 1}`}
              placeholder="g, ml…"
              value={r.unit}
              onChange={(e) =>
                setRows(
                  rows.map((x, n) =>
                    n === i ? { ...x, unit: e.target.value } : x,
                  ),
                )
              }
            />
            <Button
              type="button"
              aria-label={`Remove ingredient ${i + 1}`}
              onClick={() => setRows(rows.filter((_, n) => n !== i))}
            >
              ×
            </Button>
          </div>
        ))}
        <Button
          type="button"
          onClick={() =>
            setRows([
              ...rows,
              { name: "", quantity: null, unit: "", section: "Other" },
            ])
          }
        >
          Add ingredient
        </Button>
        <label>
          Method <span className="muted">(one step per line)</span>
          <textarea value={steps} onChange={(e) => setSteps(e.target.value)} />
        </label>
        <label>
          Notes
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={4000}
          />
        </label>
      </details>
      </div>
      {!recipe && store.agent && <p className="muted">Save a link to automatically look for ingredients, quantities, servings, and instructions. You can review the result in Recipes.</p>}
      {!store.agent && (
        <p className="muted">
          The agent is awaiting connection. You can save a link and enter
          ingredients now.
        </p>
      )}
      <button type="submit" hidden tabIndex={-1} aria-hidden="true" style={{display:'none'}} />
      <GlassActionButton className="primary rb-action" material="tinted" size="lg"
        pendingLabel="Saving…" successLabel="Saved" errorLabel="Try again"
        disabled={busy || !store.online || !store.state}
        onAction={async () => {
          try {
            if (!await save()) throw new Error('Recipe was not saved');
          } finally { setBusy(false); }
        }}>
        {recipe ? "Save changes" : store.agent && !rows.length ? "Save & import" : "Save recipe"}
      </GlassActionButton>
    </form>
  );
}

export { Basket, RecipeForm };
