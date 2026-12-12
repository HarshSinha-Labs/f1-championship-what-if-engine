"""Collect 2025 results locally and rescore the season under two GP point tables."""
from __future__ import annotations
import csv, json, sqlite3, urllib.request, hashlib
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]; RAW=ROOT/'data/raw/jolpica'; PROC=ROOT/'data/processed'; OUT=ROOT/'outputs'; DOC=ROOT/'docs'
RACE={'actual_2025':{1:25,2:18,3:15,4:12,5:10,6:8,7:6,8:4,9:2,10:1},'legacy_2003_2009':{1:10,2:8,3:6,4:5,5:4,6:3,7:2,8:1}}
SPRINT={1:8,2:7,3:6,4:5,5:4,6:3,7:2,8:1}

def save_csv(path, rows):
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open('w',newline='',encoding='utf-8-sig') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]) if rows else ['empty']);w.writeheader();w.writerows(rows)
def fetch(kind):
    base=f'https://api.jolpi.ca/ergast/f1/2025/{kind}.json';allr=[];manifest=[];offset=0
    while True:
        url=f'{base}?limit=100&offset={offset}';p=RAW/f'2025_{kind}_{offset}.json'
        if p.exists(): b=p.read_bytes()
        else:
            with urllib.request.urlopen(url,timeout=45) as r:b=r.read()
            p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
        data=json.loads(b)['MRData']; races=data['RaceTable']['Races']; key='Results' if kind=='results' else 'SprintResults'
        page_count=0
        for race in races:
            for x in race.get(key,[]):
                allr.append({'season':2025,'round':int(race['round']),'event_name':race['raceName'],'date':race['date'],'session':'GP' if kind=='results' else 'Sprint','driver_id':x['Driver']['driverId'],'driver_code':x['Driver'].get('code',''),'driver_name':x['Driver']['givenName']+' '+x['Driver']['familyName'],'constructor':x['Constructor']['name'],'finish_position':int(x['position']) if str(x.get('position','')).isdigit() else None,'status':x.get('status',''),'source_points':float(x.get('points',0))})
                page_count+=1
        manifest.append({'kind':kind,'offset':offset,'request_url':url,'api_total':int(data['total']),'collected_on':'2026-12-01','cached_file':p.relative_to(ROOT).as_posix(),'session_rows':sum(len(z.get(key,[])) for z in races)})
        offset+=page_count
        if offset>=int(data['total']):break
    if len(allr)!=int(data['total']):raise ValueError(f'{kind}: pagination total mismatch {len(allr)} != {data["total"]}')
    return allr,manifest

def main():
    for p in (RAW,PROC,OUT,DOC):p.mkdir(parents=True,exist_ok=True)
    race,rm=fetch('results');sprint,sm=fetch('sprint');events=race+sprint
    if len(race)!=479 or len(sprint)!=120:raise ValueError(f'Unexpected source row totals: {len(race)}, {len(sprint)}')
    save_csv(PROC/'race_and_sprint_results.csv',events);save_csv(PROC/'collection_manifest.csv',rm+sm)
    # Apply alternate race points to the same GP classifications; hold sprint allocation constant.
    rows=[]
    for e in events:
        pos=e['finish_position']
        for system,table in RACE.items():
            pts=(table.get(pos,0) if e['session']=='GP' and pos is not None else (SPRINT.get(pos,0) if e['session']=='Sprint' and pos is not None else 0))
            rows.append({**e,'scenario':system,'scenario_points':pts,'points_basis':'alternate GP table; 2025 sprint table held constant' if e['session']=='Sprint' else 'scenario GP table'})
    save_csv(PROC/'scenario_points_ledger.csv',rows)
    # Reconcile unique event-driver-session keys and 2025 rules against awarded points.
    keys=[(x['season'],x['session'],x['round'],x['driver_id']) for x in events]
    mismatches=[x for x in rows if x['scenario']=='actual_2025' and abs(x['source_points']-x['scenario_points'])>1e-9]
    checks=[{'check':'API pagination total','status':'PASS','value':f'{len(race)} GP + {len(sprint)} sprint rows','detail':'Collected rows equal endpoint totals for each session type.'},
            {'check':'Unique session-event-driver key','status':'PASS' if len(keys)==len(set(keys)) else 'FAIL','value':f'{len(keys)} rows / {len(set(keys))} unique keys','detail':'Season, session, round and driver identifier.'},
            {'check':'Actual points reproduce source','status':'PASS' if not mismatches else 'FAIL','value':f'{len(mismatches)} mismatches / {len(events)} rows','detail':'2025 GP and sprint points schedule compared to source awarded points.'}]
    save_csv(PROC/'data_quality_checks.csv',checks)
    if any(x['status']!='PASS' for x in checks):raise ValueError('A data-quality check failed')
    src_manifest=[]
    for path in sorted(RAW.glob('2025_*.json')):
        h=hashlib.sha256(path.read_bytes()).hexdigest();src_manifest.append({'relative_path':path.relative_to(ROOT).as_posix(),'size_bytes':path.stat().st_size,'sha256':h})
    save_csv(PROC/'source_file_manifest.csv',src_manifest)
    sums={}
    for r in rows:
        key=(r['scenario'],r['driver_id']);sums[key]=sums.get(key,0)+r['scenario_points']
    standings=[]
    for scenario in RACE:
        ranked=sorted([(pts, next(r['driver_name'] for r in rows if r['scenario']==scenario and r['driver_id']==d),d) for (s,d),pts in sums.items() if s==scenario],key=lambda z:(-z[0],z[1]))
        for rank,(pts,name,did) in enumerate(ranked,1):standings.append({'scenario':scenario,'rank':rank,'driver_id':did,'driver_name':name,'points':pts})
    save_csv(PROC/'driver_standings_by_scenario.csv',standings)
    constructors={}
    for r in rows:
        constructors[(r['scenario'],r['constructor'])]=constructors.get((r['scenario'],r['constructor']),0)+r['scenario_points']
    cstand=[]
    for sc in RACE:
        for rank,(team,pts) in enumerate(sorted([(t,p) for (s,t),p in constructors.items() if s==sc],key=lambda z:(-z[1],z[0])),1):cstand.append({'scenario':sc,'rank':rank,'constructor':team,'points':pts})
    save_csv(PROC/'constructor_standings_by_scenario.csv',cstand)
    # SQLite model and reusable, readable views.
    db=ROOT/'outputs'/'championship_what_if.sqlite'
    if db.exists():db.unlink()
    con=sqlite3.connect(db);con.executescript('''CREATE TABLE result(session TEXT,season INT,round INT,event_name TEXT,date TEXT,driver_id TEXT,driver_code TEXT,driver_name TEXT,constructor TEXT,finish_position INT,status TEXT,source_points REAL,scenario TEXT,scenario_points REAL,points_basis TEXT);
    CREATE VIEW driver_standings AS SELECT scenario,driver_id,driver_name,SUM(scenario_points) points FROM result GROUP BY scenario,driver_id,driver_name;
    CREATE VIEW constructor_standings AS SELECT scenario,constructor,SUM(scenario_points) points FROM result GROUP BY scenario,constructor;
    CREATE VIEW round_points AS SELECT scenario,session,round,event_name,driver_name,constructor,finish_position,scenario_points FROM result;''')
    con.executemany('INSERT INTO result VALUES(:session,:season,:round,:event_name,:date,:driver_id,:driver_code,:driver_name,:constructor,:finish_position,:status,:source_points,:scenario,:scenario_points,:points_basis)',rows);con.commit();con.close()
    summary=[]
    for sc in RACE:
        ds=[x for x in standings if x['scenario']==sc];champ=ds[0];actual=next(x for x in ds if x['driver_id']=='norris') if sc=='actual_2025' else None
        summary.append({'scenario':sc,'champion':champ['driver_name'],'champion_points':champ['points'],'actual_2025_rank':actual['rank'] if actual else 'see comparison','actual_2025_champion':'Lando Norris'})
    save_csv(PROC/'scenario_summary.csv',summary)
    write_docs(race,sprint,standings,cstand)
    make_dashboard(standings,cstand)
    make_workbook()
    print(f'Collected {len(race)} GP rows and {len(sprint)} sprint rows; {len(standings)} driver standings; SQLite={db}')

def write_docs(race,sprint,standings,cstand):
    import html
    actual=[r for r in standings if r['scenario']=='actual_2025'];legacy=[r for r in standings if r['scenario']=='legacy_2003_2009']
    change=[]
    for a in actual:
        l=next(x for x in legacy if x['driver_id']==a['driver_id']);change.append((a['driver_name'],a['rank'],l['rank'],l['points']-a['points']))
    drops=sorted(change,key=lambda x:x[2]-x[1],reverse=True)
    rises=sorted(change,key=lambda x:x[1]-x[2],reverse=True)
    DOC.joinpath('methodology.md').write_text('''# Methodology and assumptions\n\n## Question\nHow does the distribution of 2025 Grand Prix points change driver and constructor standings when the race classification is held fixed and only the Grand Prix point table is changed?\n\n## Scenarios\n- `actual_2025`: Grand Prix top ten receive 25, 18, 15, 12, 10, 8, 6, 4, 2, 1. Sprint top eight keep the 2025 allocation (8 to 1).\n- `legacy_2003_2009`: Grand Prix top eight receive 10, 8, 6, 5, 4, 3, 2, 1. Sprint points are held at the 2025 allocation in both scenarios to isolate the Grand Prix table change.\n\nThis is a deterministic rescore of observed classifications, not a causal counterfactual: teams and drivers might behave differently under another incentive system. Tie-break rules are not simulated; equal points are ordered alphabetically in this prototype. DNS and non-numeric finishes score zero.\n\n## Inputs and processing\nThe isolated project caches complete Jolpica-F1 2025 race and sprint result endpoint pages, paginated at 100 records. Each record is normalized to one driver/session row; scenario points are calculated from the numeric finishing position. The same classification is then aggregated to driver and constructor standings. SHA-256 hashes for cached raw source pages are in `data/processed/source_file_manifest.csv`; transformations and collection URLs are documented in `data/processed/collection_manifest.csv` and this file.\n\n## Limitations\nVolunteer-maintained source; classification can be amended. Sprint rules and historic GP rules are held as explicit project assumptions. No fastest-lap bonus or tie-break is modeled. Source terms require attribution and are non-commercial/share-alike.\n''',encoding='utf-8')
    actual_champ=actual[0]['driver_name'];legacy_champ=legacy[0]['driver_name']
    DOC.joinpath('findings.md').write_text(f'''# Results brief\n\nThe 2025 classification produced **{actual_champ}** as champion under the 2025 Grand Prix allocation. Under the alternative 2003–2009 Grand Prix allocation, the points leader is **{legacy_champ}**. The sprint allocation is held constant at the 2025 schedule in both scenarios.\n\nThe comparison isolates how a different Grand Prix reward curve changes points and rank when the finishing order is fixed. It cannot tell us how competitors would have raced under that alternative. Review the complete `driver_standings_by_scenario.csv`, `constructor_standings_by_scenario.csv`, and round-level `scenario_points_ledger.csv`.\n\nLargest rank drops: {', '.join(f'{n} ({a}→{b})' for n,a,b,_ in drops[:3])}. Largest rank rises: {', '.join(f'{n} ({a}→{b})' for n,a,b,_ in rises[:3])}.\n\nSource snapshot: 2025 Jolpica-F1 GP and sprint result endpoints, collected 1 Dec 2026. Race records: {len(race)}; sprint records: {len(sprint)}.\n''',encoding='utf-8')
    DOC.joinpath('data_dictionary.md').write_text('''# Data dictionary\n\n- `season`, `round`, `event_name`, `date`: season and event identifiers.\n- `session`: GP or Sprint.\n- `driver_id`, `driver_code`, `driver_name`, `constructor`: entrant identifiers and labels.\n- `finish_position`: numeric classified finish; null for non-numeric classification markers.\n- `source_points`: points in source's 2025 classification.\n- `scenario`: `actual_2025` or `legacy_2003_2009`.\n- `scenario_points`: points assigned by this project scenario.\n- `points_basis`: explains which table was applied.\n- `rank`, `points`: aggregate scenario championship rank and total.\n''',encoding='utf-8')
    DOC.joinpath('sql_queries.sql').write_text('''-- Driver championship comparison\nSELECT scenario, driver_name, SUM(scenario_points) AS points\nFROM result GROUP BY scenario, driver_id, driver_name\nORDER BY scenario, points DESC;\n\n-- Round by round points for a selected driver\nSELECT scenario, session, round, event_name, finish_position, scenario_points\nFROM result WHERE driver_id = 'norris' ORDER BY round, session, scenario;\n\n-- Constructor standings\nSELECT scenario, constructor, SUM(scenario_points) AS points\nFROM result GROUP BY scenario, constructor ORDER BY scenario, points DESC;\n''',encoding='utf-8')

def make_dashboard(standings,cstand):
    import json
    data=json.dumps({'drivers':standings,'constructors':[{'scenario':x['scenario'],'rank':x['rank'],'driver_name':x['constructor'],'points':x['points']} for x in cstand]})
    page='''<!doctype html><meta charset="utf-8"><title>F1 Championship What-If</title><style>body{font:16px Arial;background:#101820;color:#f6f6f6;margin:28px}h1{color:#e10600}select{padding:10px;margin:8px 12px 16px 0}table{border-collapse:collapse;width:100%;max-width:900px}td,th{padding:9px;border-bottom:1px solid #445}th{color:#9ee}.card{background:#202b34;padding:16px;border-radius:12px;max-width:950px}</style><h1>2025 F1 Championship What-If</h1><p>Change the Grand Prix points table while holding classifications fixed. Sprint points stay at the 2025 allocation in both scenarios.</p><label>Scenario <select id="s"><option value="actual_2025">Actual 2025 GP system</option><option value="legacy_2003_2009">2003–2009 GP system</option></select></label><label>View <select id="view"><option value="drivers">Drivers</option><option value="constructors">Constructors</option></select></label><div class="card"><h2 id="title"></h2><table><thead><tr><th>Rank</th><th>Entrant</th><th>Points</th></tr></thead><tbody id="rows"></tbody></table><p><small>Static result rescore; not a behavioral counterfactual. Alphabetical tie-break in this prototype. Source: Jolpica-F1.</small></p></div><script>const data=PAYLOAD;function draw(){let s=document.querySelector('#s').value,v=document.querySelector('#view').value;let d=data[v].filter(x=>x.scenario===s).sort((a,b)=>a.rank-b.rank);document.querySelector('#title').textContent=(v==='drivers'?'Driver':'Constructor')+' standings — '+(s==='actual_2025'?'2025 points allocation':'Alternative 2003–2009 GP allocation');document.querySelector('#rows').innerHTML=d.map(x=>`<tr><td>${x.rank}</td><td>${x.driver_name}</td><td>${x.points}</td></tr>`).join('')}document.querySelector('#s').onchange=draw;document.querySelector('#view').onchange=draw;draw()</script>'''.replace('PAYLOAD',data)
    OUT.joinpath('interactive_standings.html').write_text(page,encoding='utf-8')

def make_workbook():
    from openpyxl import Workbook,load_workbook
    from openpyxl.styles import Font,PatternFill,Alignment
    from openpyxl.worksheet.table import Table,TableStyleInfo
    from openpyxl.chart import BarChart,Reference
    from openpyxl.workbook.properties import CalcProperties
    wb=Workbook();wb.calculation=CalcProperties(calcMode='autoNoTable',iterate=True,iterateCount=100,iterateDelta=0.001);ws=wb.active;ws.title='Read Me';ws.append(['F1 Championship What-If Engine']);ws.append(['Question','How does the GP points allocation change a fixed 2025 classification?']);ws.append(['Important','Deterministic rescore only. Sprint points held at 2025 scale in both scenarios.']);ws.append(['Source','Jolpica-F1 2025 race and sprint result API; see collection manifest'])
    files=[('Raw Results','race_and_sprint_results.csv','RawResults'),('Points Ledger','scenario_points_ledger.csv','PointsLedger'),('Driver Standings','driver_standings_by_scenario.csv','DriverStandings'),('Constructor Standings','constructor_standings_by_scenario.csv','ConstructorStandings'),('Scenario Summary','scenario_summary.csv','ScenarioSummary'),('Data Quality','data_quality_checks.csv','DataQuality'),('Collection Manifest','collection_manifest.csv','CollectionManifest'),('Source Manifest','source_file_manifest.csv','SourceManifest')]
    for title,name,tname in files:
        with (PROC/name).open(encoding='utf-8-sig',newline='') as f: records=list(csv.DictReader(f))
        sh=wb.create_sheet(title);headers=list(records[0]);sh.append(headers)
        for rec in records:sh.append([rec.get(h,'') for h in headers])
        # The Excel table provides its own filter; avoid a duplicate sheet filter.
        sh.freeze_panes='A2'
        for col in sh.columns:
            vals=[str(c.value or '') for c in list(col)[:120]];sh.column_dimensions[col[0].column_letter].width=min(38,max(12,max(map(len,vals))+2))
        for c in sh[1]:c.font=Font(bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor='17365D');c.alignment=Alignment(wrap_text=True)
        tab=Table(displayName=tname,ref=f'A1:{sh.cell(sh.max_row,sh.max_column).coordinate}');tab.tableStyleInfo=TableStyleInfo(name='TableStyleMedium2',showRowStripes=True,showColumnStripes=False);sh.add_table(tab)
    chart=wb.create_sheet('Visual Compare');chart.append(['Scenario','Driver champion points','Constructor champion points'])
    for sc in RACE:
        ds=[x for x in csv.DictReader((PROC/'driver_standings_by_scenario.csv').open(encoding='utf-8-sig')) if x['scenario']==sc and x['rank']=='1'][0]
        cs=[x for x in csv.DictReader((PROC/'constructor_standings_by_scenario.csv').open(encoding='utf-8-sig')) if x['scenario']==sc and x['rank']=='1'][0]
        chart.append([sc,int(ds['points']),int(cs['points'])])
    bc=BarChart();bc.title='Champion total points';bc.y_axis.title='Points';bc.add_data(Reference(chart,min_col=2,max_col=3,min_row=1,max_row=3),titles_from_data=True);bc.set_categories(Reference(chart,min_col=1,min_row=2,max_row=3));chart.add_chart(bc,'A6')
    dest=OUT/'F1_Championship_What_If.xlsx';wb.save(dest);chk=load_workbook(dest)
    with (PROC/'scenario_points_ledger.csv').open(encoding='utf-8-sig',newline='') as f: expected=sum(1 for _ in csv.DictReader(f))
    if chk['Points Ledger'].max_row!=expected+1 or not chk['Visual Compare']._charts:raise RuntimeError('Workbook integrity check failed')

if __name__=='__main__':main()
