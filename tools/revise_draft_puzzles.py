"""Authored Mars/Moon puzzle-map drafts; regenerate next-world-drafts afterwards.
This records design hypotheses, not proof of playability or balanced difficulty.
"""
import json
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'design/mars-moon-stages.json'
data=json.loads(P.read_text())
def D(l,r,y,ladder=None):
 d={'l':[.5,l],'r':[.5,r],'y':y}
 if ladder:d['ladder']=ladder
 return d
def G(c,n,y,gold=False):
 d={'c':[.5,c],'n':n,'y':y}
 if gold:d['gold']=True
 return d
# Each entry names its intended tactical purpose; all consequences require testing.
mars=[
 ([D(-200,-105,225,'L')],[G(-145,4,145),G(85,4,195)],'A perch gives an elevated firing angle at a roof while the opposite row divides the open lane.'),
 ([D(75,190,175,'R'),D(-180,-50,270)],[G(35,5,175),G(-115,3,200)],'Climb to the roof and descend to the left terrace; upper glass can be opened to change the firing lane.'),
 ([D(-225,-135,215,'L'),D(130,220,260,'R')],[G(0,7,215),G(160,3,165)],'Two ladder perches approach a glass span; opening the span changes cover under the upper lane.'),
 ([D(-215,-125,270,'L'),D(-75,20,205,'R')],[G(95,5,205),G(-30,4,120),G(-145,2,180)],'Two elevations create distinct shots through a low bridge and under a high lintel.'),
 ([D(-45,135,150,'R'),D(-235,60,270)],[G(-150,1,200,True),G(-165,4,125),G(195,3,245)],'Optional fixed gold: climb the high deck, drop left onto the lower terrace and shoot up; floor fire is screened.'),
 ([D(-225,-140,145,'L'),D(135,220,145,'R'),D(-95,100,270)],[G(-68,4,145),G(64,4,145),G(0,3,205)],'Breakable spans flank a central opening; a lower island offers a firing position after a controlled drop.'),
 ([D(-225,-135,245,'L'),D(-40,45,165,'R'),D(145,230,260,'R')],[G(-125,3,200),G(95,4,165),G(145,3,115)],'Three elevations offer different approaches to staggered cover and force timing between exposed lanes.'),
 ([D(-230,-140,150,'L'),D(-80,15,260),D(130,220,190,'R')],[G(-95,4,150),G(55,4,190),G(-25,3,215)],'Cross the left glass ledge before opening it, then drop to the lower shelf for a different firing angle.'),
 ([D(-225,-135,270,'L'),D(-105,-20,200,'R'),D(35,120,145,'L'),D(145,230,230,'R')],[G(-155,3,180),G(0,3,110),G(105,3,260)],'A four-perch route separates high and low threats; three glass banks can be removed in different orders.'),
 ([D(-230,-140,205,'L'),D(-75,10,135,'R'),D(25,110,250,'L'),D(145,230,165,'R')],[G(-100,3,135),G(75,4,105),G(120,4,290),G(-155,3,245)],'Finale combines staggered perches, a low screen and glass above both approach routes.')]
moon=[
 ([D(115,205,235,'R')],[G(145,3,150),G(-85,4,195)],'The ladder opens a high shot while a separate glass shelf changes the lower lane.'),
 None,
 ([D(-100,-15,160,'R'),D(100,195,175,'R')],[G(0,3,110),G(145,3,205)]+[{'c':[0,110],'n':1,'y':y} for y in [*range(236,333,6),350]],'A small ball begins in a left-hand chamber. Its wall is a stack of breakable panes: remove the bottom pane to open a low escape; elevated decks give alternate firing positions.'),
 ([D(-205,-120,165,'L'),D(65,155,275,'R')],[G(-70,5,165),G(90,4,225),G(150,3,115)],'A glass extension from the high perch becomes a destructible route above a lower shooting position.'),
 ([D(-225,-140,230,'L'),D(140,225,235,'R')],[G(0,9,150),G(0,5,285),G(-160,2,160)],'Two ladders flank a high canopy and low screen; break openings to change access to bouncing balls.'),
 ([D(-225,-135,270,'L'),D(-75,10,190,'R'),D(110,195,150,'L')],[G(-120,3,225),G(40,4,110),G(185,3,255)],'Three terraces split the stage into upper firing positions and a low protected lane.'),
 ([D(-205,-115,140,'L'),D(15,105,220,'L'),D(145,230,275,'R')],[G(-65,5,260),G(105,4,155),G(-140,3,90)],'A low glass screen and high lintel ask the player to use both a floor lane and elevated shots.'),
 ([D(-225,-135,185,'L'),D(-90,-5,270),D(35,120,150,'L')],[G(-140,4,105),G(165,3,230),G(-45,4,185)],'Climb left, cross a destructible ledge and drop to the lower terrace; opening glass trades cover for access.'),
 ([D(-225,-135,145,'L'),D(-100,-15,235,'R'),D(30,115,275,'L'),D(145,230,190,'R')],[G(-165,3,95),G(0,5,145),G(125,3,105),G(-70,3,295)],'Four routes and staggered screens require switching between upper and lower ball lanes.'),
 ([D(-225,-140,255,'L'),D(-100,-15,175,'R'),D(30,115,225,'L'),D(145,230,140,'R')],[G(-145,4,105),G(15,5,115),G(110,3,295),G(155,3,190)],'Finale combines staggered perches, high glass and a low screen; breaking each changes available safe lanes.')]
for name,entries in [('mars',mars),('moon',moon)]:
 for item,entry in zip(data[name],entries):
  if entry is None:continue
  decks,glass,purpose=entry;item['decks']=decks;item['glass']=glass;item['puzzle_note']=purpose
# Moon 2's east glass must not block the ascent of the right ladder.
data['moon'][1]['glass'][2]['c']=[.5,190]
data['moon'][1]['decks'][1]['r']=[.5,60]
# A deliberately confined small ball; the other two remain outside the wall.
data['moon'][2]['balls']=[[.08,300,1,1],[.60,85,3,1],[.82,200,2,-1]]
P.write_text(json.dumps(data,indent=2)+'\n')
