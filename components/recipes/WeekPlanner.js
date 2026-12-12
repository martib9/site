import { useEffect, useRef, useState } from 'react';
import { candidates, shortlist } from '../../lib/recipes/planner.mjs';

export default function WeekPlanner({store, close}) {
  const {state} = store;
  const [replace,setReplace] = useState(false);
  const [fridge,setFridge] = useState(''), [pantry,setPantry] = useState('');
  const [count,setCount] = useState(7), [servings,setServings] = useState(2);
  const [draft,setDraft] = useState(null), [busy,setBusy] = useState(''), [error,setError] = useState('');
  const heading = useRef(null), request = useRef(null);
  const pool = candidates(state,replace);
  const size = Math.min(count,pool.length);
  const ai = store.agent && !store.preview;
  const stale = draft && draft.revision !== state.revision;
  useEffect(()=>{
    heading.current.focus({preventScroll:true});
    heading.current.scrollIntoView({block:'start'});
    return () => request.current?.abort();
  },[Boolean(draft)]);

  async function generate(local) {
    setBusy('Choosing meals…'); setError('');
    try {
      if (local) {
        const picks = shortlist(pool,fridge,pantry).slice(0,size).map(r=>({
          id:r.id, reason:r.matches.length ? 'Matches '+r.matches.slice(0,4).join(', ') : 'No exact ingredient match'
        }));
        setDraft({picks,revision:state.revision,local:true});
      } else {
        const controller = new AbortController();
        request.current = controller;
        const response = await fetch('/api/recipes/plan',{
          method:'POST',headers:{'Content-Type':'application/json'}, signal:controller.signal,
          body:JSON.stringify({fridge,pantry,count:size,replace})
        });
        const data = await response.json();
        if (!response.ok) throw Error(data.error || 'Could not plan this week.');
        setDraft(data);
      }
    } catch (e) {
      if (e.name !== 'AbortError') setError(e instanceof TypeError ? 'Check your connection and try again.' : e.message);
    } finally { setBusy(''); }
  }

  async function apply() {
    setBusy('Saving…'); setError('');
    try {
      const ok = await store.act({type:'applyWeekPlan',ids:draft.picks.map(p=>p.id),replace,servings,expectedRevision:draft.revision});
      if (ok) close();
      else setError('Could not save this plan. Refresh and try again.');
    } finally { setBusy(''); }
  }
  const numbers = n => Array.from({length:n},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>);
  return <section className="action-panel rb-planner" aria-labelledby="plan-title">
    <h2 id="plan-title" tabIndex={-1} ref={heading}>{draft ? 'Review your week' : 'Plan your week'}</h2>
    {!draft ? <>
      {Object.keys(state.week).length > 0 && <label>Current week
        <select value={replace?'replace':'add'} disabled={!!busy} onChange={e=>setReplace(e.target.value==='replace')}>
          <option value="add">Keep meals and add more</option><option value="replace">Replace this week</option>
        </select>
      </label>}
      {pool.length ? <>
        <label>What’s in the fridge?
          <textarea disabled={!!busy} rows={2} placeholder="Eggs, feta, half a lemon…" maxLength={1200} value={fridge} onChange={e=>setFridge(e.target.value)} />
        </label>
        <label>Pantry and freezer
          <textarea disabled={!!busy} rows={2} placeholder="Rice, canned tomatoes, frozen salmon…" maxLength={1200} value={pantry} onChange={e=>setPantry(e.target.value)} />
        </label>
        <div className="rb-plan-sizes">
          <label>Meals<select disabled={!!busy} value={size} onChange={e=>setCount(Number(e.target.value))}>{numbers(Math.min(21,pool.length))}</select></label>
          <label>Servings each<select disabled={!!busy} value={servings} onChange={e=>setServings(Number(e.target.value))}>{numbers(12)}</select></label>
        </div>
        <p>{ai ? 'AI uses your lists and saved recipes to suggest meals. Review before saving.' : (store.preview ? 'Sample preview · Uses local ingredient matching. AI runs in the connected household.' : 'AI is unavailable. Use local ingredient matching instead.')}</p>
        <button className="primary" disabled={!!busy || !store.online} onClick={()=>generate(!ai)}>{busy || (ai?'Suggest meals with AI':'Match ingredients')}</button>
        {ai && error && <button disabled={!!busy} onClick={()=>generate(true)}>Match ingredients instead</button>}
      </> : <p>{state.recipes.length ? 'All saved recipes are already planned. Choose “Replace this week” to make a new plan.' : 'Add recipes to your collection to start planning.'}</p>}
    </> : <>
      <p>{draft.local?'Ingredient matches':'AI suggestions'} · {draft.picks.length} meals · {servings} servings each</p>
      {stale ? <p role="alert">Your collection changed. Go back and generate a fresh plan.</p> :
        draft.picks.map(({id,reason},i)=>{
          const current = pool.find(r=>r.id===id);
          return <div key={id} className="rb-plan-pick">
            <label>{current?.mealType} · {i+1}
              <select aria-label={'Recipe '+(i+1)} value={id} disabled={!!busy} onChange={e=>setDraft({...draft,picks:draft.picks.map((p,j)=>i===j?{id:e.target.value,reason:'Your choice'}:p)})}>
                {pool.filter(r=>r.id===id || !draft.picks.some(p=>p.id===r.id)).map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
            <p>{reason}</p>
            <button disabled={!!busy || draft.picks.length===1} onClick={()=>setDraft({...draft,picks:draft.picks.filter(p=>p.id!==id)})}>Remove</button>
          </div>;
        })}
      <p>{replace?'This replaces the current week and resets its cooked checkmarks.':'Your existing meals and checkmarks stay.'} The basket stays unchanged.</p>
      <button className="primary" disabled={!!busy || !store.online || stale} onClick={apply}>{busy || (replace?'Replace this week':'Add to this week')}</button>
      <button disabled={!!busy} onClick={()=>{setDraft(null);setError('');}}>Edit inputs</button>
    </>}
    {error && <p role="alert" className="error">{error}</p>}
    <button className="quiet" disabled={busy==='Saving…'} onClick={close}>Cancel</button>
  </section>;
}
