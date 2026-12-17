"""Produce human-authored 50-stage intent matrix; hypotheses, not playtest proof."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
inv=json.loads((root/'design/campaign-puzzle-audit/inventory.json').read_text())
drafts=json.loads((root/'design/mars-moon-stages.json').read_text())
mercury=[
'Opposing rim ladders give optional firing positions under a central lintel; spot gold is over a rim.',
'One upper ladder and two downward landings lead to gold over the lowest step.',
'Two separate bowls joined by breakable bridge; gold is above one bowl.',
'High ladder and glass extension offer a route to the lower shelf; gold rewards reaching it.',
'Central canopy forms a roof, with side ladders and a gold spot over the left support.',
'Glass bridge gives access to a ladderless island; destroying it sacrifices that route.',
'West tower drops onto a ladderless lower shelf; two east towers offer alternate shots.',
'Low central shelter and glass roof provide cover, with ladders on its ends.',
'High bridge connects to two descending ladderless islands; gold is above the low island.',
'Solid outer decks and layered glass core divide movement; the gold spot is under the core.']
venus=[
'Climb a high shelf to reach or attack above the glass wing; gold above shelf.',
'Long laddered bridge screens shots from the floor; gold is above the bridge.',
'One shaft serves three platforms; glass domes split the floor into lanes.',
'Laddered tower, glass bridge and ladderless summit make traversal an explicit sequence.',
'Opposed ladder perches at different heights give alternate lines through four glass banks.',
'Upper rims and glass crust sit above a ladderless basin; gold hangs over the basin.',
'Three towers and a middle glass cap separate the gold from surrounding panes.',
'Alternating high laddered roofs and lower ladderless shelters imply drop-down routes.',
'Glass-edged high plateau leads by controlled drops to two low terraces.',
'Central tower, breakable hatches and side pens create a multi-route finale.']
earth=[
'Introductory central pier with two ladders and breakable wings.',
'High laddered step and glass tiers introduce distinct elevated firing positions.',
'Shared-shaft two-storey pier and a right ledge divide high and low lanes.',
'High gatehouse gives access to a lower ladderless quay; glass flank lanes can be opened.',
'Climb and drop into a ladderless garden to reach the fixed gold life.',
'Two ladders, layered glass and central island create a descent through an opening.',
'A breakable bridge reaches a ladderless high pier; the bridge can be lost.',
'A high bridge crosses above a lower ladderless landing and low glass row.',
'Double-glazed upper walkway hides a lower terrace; a hole can open a descent.',
'Multiple floors, a bridge and thick hatch combine the earlier traversal choices.']
texts=mercury+venus+earth
assert len(inv)==50 and len(texts)==30
out=['# Campaign puzzle review — design intent and implementation status','',
 'The first 30 entries were inspected against their existing authored geometry and source comments; these are design-intent assessments, not verified solutions. The last 20 entries are revised designs. A “retain” decision means retain provisionally, pending actual route, alternative-shot, completion and balance testing; it does not mean the stage is proven fun or fair. Difficulty ranks are targets, not measured outcomes.','','| World | Stage | Intended logic | Decision |','|---|---:|---|---|']
for i,r in enumerate(inv):
 if i<30:note=texts[i];decision='Targeted layout change' if i==6 else 'Retain existing design provisionally'
 else:
  item=drafts[r['world']][r['stage']-1];note=item['puzzle_note'];decision='Revised draft'
 out.append(f"| {r['world'].title()} | {r['stage']} — {r['name']} | {note} | {decision} |")
out+=['','## Progression and validation','',
 '- Difficulty is intended to rise by combining additional moving threats, narrower decision windows and more involved routes. The ten-stage rank and current per-world pace are design inputs, not proof of monotonic difficulty.',
 '- Mercury uses straight-line rotating stones; all other worlds use gravity-driven balls. Do not infer the same containment from matching geometry.',
 '- Moon 3 has a dedicated simulated containment-and-release test. Mars 5 and Moon 2 have gold-shot, pickup collection and controlled ladder/drop tests. Mercury 7 has a controlled climb/drop test. All ladders have no-hazard climb tests; the remaining stage-specific intentions are not individually verified.',
 '- The baseline inventory is a before-revision snapshot; run the audit tool separately to refresh it only if that baseline is no longer needed.',
 '- Ball/stone pace now rises across all 50 stages, including world transitions, verified by `tests/campaign-pace-progression.mjs`. This raises early Venus and Earth speeds considerably. Starter counts still reset from 10 to 1 at each world, so this is a progressive speed baseline, not proof of progressively harder play.',
 '- Inspect all floor/ladder/diagonal shots, all split tiers, pickup collection, destruction orders, timers and human/device play before treating designs as final.']
(root/'design/campaign-puzzle-audit/review.md').write_text('\n'.join(out)+'\n')
print('Wrote 50-stage intent matrix with provisional decisions.')
