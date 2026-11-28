import json,glob,sys,os
DATA=sys.argv[1]; OUT=sys.argv[2]
def secs(t):
    if not t: return 0
    return t.get('days',0)*86400+t.get('hours',0)*3600+t.get('minutes',0)*60+t.get('seconds',0)
RES={'Gold':'G','Elixir':'E','Dark Elixir':'D','Gold or Elixir':'GE','Builder Gold':'BG','Builder Elixir':'BE','Gems':'GM','Season Challenge Points':'SCP'}
CAT={'defense':'defense','trap':'trap','wall':'wall','army':'army','research':'army','resource':'resource','other':'other','town-hall':'townhall','hero':'hero','pet':'pet','troop':'troop','spell':'spell','siege-machine':'siege','hero-equipment':'equipment','guardian':'guardian','crafted-defense':'crafted','builder-hall':'townhall'}
ents={}; skipped=[]
def req(l):
    r={}
    for k,a in (('townHallRequired','t'),('laboratoryRequired','l'),('heroHallLevelRequired','h'),('petHouseLevelRequired','p'),('blacksmithLevelRequired','s'),('builderHallRequired','b'),('builderHallLevelRequired','b'),('starLabRequired','sl')):
        if l.get(k) is not None: r[a]=l[k]
    return r
for f in sorted(glob.glob(DATA+'/home/**/*.json',recursive=True)+glob.glob(DATA+'/builder/**/*.json',recursive=True)):
    if '/leagues/' in f: continue
    d=json.load(open(f))
    if not isinstance(d,dict) or 'levels' not in d and 'modules' not in d: skipped.append(f); continue
    v='b' if '/builder/' in f else 'h'
    c=CAT.get(d.get('category'),d.get('category'))
    if '/helpers/' in f: c='helper'
    key=d.get('dataId') or d['id']
    e={'id':key,'n':d['name'],'v':v,'c':c,'slug':d['id']}
    if c=='equipment': e['hero']=d.get('hero'); e['rar']=d.get('rarity')
    ap=d.get('availablePerTownHall') or d.get('availablePerBuilderHall')
    if ap:
        e['cnt']={str(a.get('townHallLevel',a.get('builderHallLevel'))):a['count'] for a in ap}
        am={str(a.get('townHallLevel')):a['countAfterMerges'] for a in ap if 'countAfterMerges' in a}
        if am: e['cntm']=am
    L=[];SC=[]
    for l in d.get('levels',[]):
        if c=='equipment':
            row=[l['level'],[l.get('upgradeShinyOre',0),l.get('upgradeGlowingOre',0),l.get('upgradeStarryOre',0)],'O',0,req(l)]
        else:
            cost=l.get('buildCost',l.get('researchCost',l.get('upgradeCost',0))) or 0
            res=l.get('buildCostResource',l.get('researchCostResource',l.get('upgradeCostResource',d.get('recruitmentCostResource',''))))
            t=secs(l.get('buildTime',l.get('researchTime',l.get('upgradeTime'))))
            row=[l['level'],cost,RES.get(res,res or ''),t,req(l)]
            if c=='helper' and 'townHallRequired' not in row[4] and d.get('townHallRequired'): row[4]['t']=d['townHallRequired']
        (SC if l.get('supercharge') else L).append(row)
    e['L']=L
    if SC: e['sc']=SC
    if c=='crafted':
        e['phase']=d.get('craftingPhase'); e['cur']=bool(d.get('isCurrent'))
        e['mods']=[{'id':m.get('dataId'),'n':m['name'],'L':[[u['level'],u.get('buildCost',0),RES.get(u.get('buildCostResource'),''),secs(u.get('buildTime')),{'ss':u.get('sparkyStones',0)}] for u in m['upgrades']]} for m in d.get('modules',[])]
    if c=='townhall' and v=='h':
        e['weap']={}
        for l in d['levels']:
            w=l.get('weapon')
            if w: e['weap'][str(l['level'])]={'n':w['name'],'L':[[x['level'],x.get('buildCost',0),RES.get(x.get('buildCostResource'),''),secs(x.get('buildTime')),{}] for x in w['levels']]}
    if str(key) in ents: key=f"{key}:{v}"; e['id']=key
    ents[str(key)]=e
# ---- corrections & additions (Nov 2026) ----
notes=[]
def setlv(eid,level,**kw):
    e=ents[str(eid)]
    for r in e['L']:
        if r[0]==level:
            if 'secs' in kw: r[3]=kw['secs']
            if 'cost' in kw: r[1]=kw['cost']
            return
    e['L'].append([level,kw.get('cost'),kw.get('res',''),kw.get('secs'),kw.get('req',{})]); e['L'].sort(key=lambda r:r[0])
D=86400
for L in range(46,51): setlv(28000004,L,secs=7*D)
for h in (28000000,28000001):
    for L in range(96,101): setlv(h,L,secs=7*D)
notes.append('Royal Champion 46-50 and Barbarian King / Archer Queen 96-100 set to 7 days (cocwarbase, matches in-game timer reported Nov 2026).')
setlv(1000020,10,cost=18500000,res='E',secs=10*D+12*3600,req={'t':17})
notes.append('Spell Factory level 10 added at TH17 (18.5M Elixir, 10d 12h; clashrecord TH19 notes) — unlocks Heroic Spell.')
th=ents['1000001']
if '17' in th['weap']: th['weap']['17']['L']=th['weap']['17']['L'][:1]
notes.append('TH17 Inferno Artillery is a single level since the 16 Nov 2026 update.')
setlv(1000001,19,cost=27000000,res='G',secs=13*D,req={})
notes.append('Town Hall 19 added (27M Gold, 13 days). Most TH19 levels are NOT in this database yet — add them in the Database tab.')
ents['1000106']={'id':1000106,'n':'Squad Barracks','v':'h','c':'army','slug':'squad-barracks','unv':1,'cnt':{str(t):1 for t in range(8,20)},'L':[[i+1,None,'E',None,{'t':8+i}] for i in range(12)]}
ents['26000153']={'id':26000153,'n':'Heroic Spell','v':'h','c':'spell','slug':'heroic-spell','unv':1,'L':[[1,0,'E',0,{'t':17}],[2,None,'E',13*D,{'t':17}],[3,None,'E',None,{'t':18}],[4,None,'E',None,{'t':19}]]}
ents['4000195']={'id':4000195,'n':'Barch Squad','v':'h','c':'squad','slug':'barch-squad','unv':1,'L':[[1,0,'',0,{'t':8}],[2,None,'',None,{'t':19}]]}
ents['4000196']={'id':4000196,'n':'Giant Wizard Squad','v':'h','c':'squad','slug':'giant-wizard-squad','unv':1,'L':[[1,0,'',0,{'t':9}],[2,None,'',None,{'t':19}]]}
notes.append('Squad Barracks, Heroic Spell and two Squads added from the TH19 release notes; costs/times mostly unknown (marked unverified).')
# helpers: dataset gives 93000002 to Prospector; exports show it with levels >1, so treat 93000002 = Alchemist, 93000003 = Prospector
alc=ents.pop('alchemist'); pro=ents.pop('93000002')
alc['id']=93000002; pro['id']=93000003; ents['93000002']=alc; ents['93000003']=pro
notes.append('Helper IDs: 93000002 read as Alchemist and 93000003 as Prospector (the source labels these differently, but export levels only fit this way).')
for k in list(ents):
    if not str(k).replace(':b','').isdigit() and ents[k]['c'] not in ('crafted',): pass
db={'version':'2026-11-28','source':'clash-of-clans-data (github.com/chiefpansancolt/clash-of-clans-data, 5 Nov 2026) + Nov 2026 corrections','notes':notes,'e':ents}
json.dump(db,open(OUT,'w'),separators=(',',':'))
print(len(ents),'entities', os.path.getsize(OUT)//1024,'KB'); print('skipped',skipped)
print(sorted(k for k in ents if not k.split(':')[0].isdigit()))
# storage capacities
db=json.load(open(OUT))
src=DATA+'/home/resource-buildings/'
for n,i in (('gold-storage','1000005'),('elixir-storage','1000003'),('dark-elixir-storage','1000024')):
    d=json.load(open(src+n+'.json')); db['e'][i]['cap']={str(l['level']):l.get('capacity') for l in d['levels']}
th=json.load(open(DATA+'/home/town-hall/town-hall.json'))
db['e']['1000001']['stor']={str(l['level']):l.get('storageCapacity') for l in th['levels'] if l.get('storageCapacity')}
json.dump(db,open(OUT,'w'),separators=(',',':'))
db=json.load(open(OUT))
for p,i in ((DATA+'/home/walls/wall.json','1000010'),(DATA+'/builder/walls/wall.json','1000033')):
    w=json.load(open(p)); db['e'][i]['wr']={str(l['level']):l.get('wallRings',0) for l in w['levels'] if l.get('wallRings')}
json.dump(db,open(OUT,'w'),separators=(',',':'))
