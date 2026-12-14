# Methodology: SafeCom (Safe Community)

**Mapping Community Safety & Resilience**: Safety Preparedness Index (SPI) and Risk Priority Score (RPS) for community facilities in Malawi

## 1. Purpose and research questions

**Main question:** How can the disaster preparedness of community facilities be systematically measured, kept up to date by the communities that run them, and represented spatially so that support can be prioritised?

**Sub-questions**

1. Which observable indicators describe the preparedness of a community facility, and which of them are common to all facility types?
2. How can one index stay comparable across facility types (schools, health facilities, markets, shelters, water points) while still reflecting what matters for each type?
3. How can preparedness be combined with hazard, exposure and accessibility layers to rank where support is most urgent?
4. Can facility managers reliably maintain this information through a crowdsourced web GIS with administrator verification?

**Scope: a preparedness decision-support system, not an early warning system.** In the four elements of a people-centred early warning system (UNDRR/WMO: risk knowledge; monitoring and forecasting; warning dissemination and communication; response capability), SafeCom works only on **risk knowledge** (where facilities, hazards and past floods are) and **response capability** (how prepared each facility is, and what to improve first). It does **not** forecast hazards, monitor rivers or rainfall in real time, or disseminate warnings; in Malawi these functions belong to the Department of Climate Change and Meteorological Services (DCCMS), the Department of Water Resources and DoDMA. SafeCom operates mainly *before* the rainy season (assessment, planning, budgeting) and *after* floods (recording what happened and learning from it), and is intended to complement, not duplicate, the national early warning system.

**Approach in one line:** each facility is scored against a weighted checklist made of a shared core and a few type-specific items to give an SPI (0–100). Facilities are placed on a map with flood hazard, exposure and accessibility layers. Facility managers keep the data current, and administrators verify accounts and new facilities.

## 2. Conceptual basis

- **Risk framing.** Risk is treated in the standard *hazard × vulnerability × exposure* form. Preparedness is treated as the inverse of one component of vulnerability: for the same hazard and the same number of people, a better-prepared facility is less vulnerable.
- **Sendai Framework for Disaster Risk Reduction 2015–2030.** SafeCom operationalises Priority 4, *enhancing disaster preparedness for effective response*, at the level of individual community facilities.
- **Sector frameworks behind the type-specific items**:
  - **Schools:** the Comprehensive School Safety Framework (safe learning facilities, school disaster management, risk-reduction education).
  - **Health facilities:** the WHO/PAHO Hospital Safety Index concept of keeping critical services running during and after a hazard.
  - **Evacuation centres, places of worship and community halls used as shelters:** Sphere minimum standards for shelter and WASH, and camp coordination and camp management guidance.
  - **Water points:** water-safety principles (protecting the source, testing after floods, community management).
- **Community-based DRM.** Facility managers and committees report and update their own facility. This follows community-based disaster risk management practice and the national DRM system coordinated by the Department of Disaster Management Affairs (DoDMA).

## 3. Facility typology

| Type | Examples (category) | "People served" means | "Staff" means |
|---|---|---|---|
| School | Primary, secondary, tertiary, ECD | Learners | Teachers |
| Evacuation centre | Designated centre, temporary camp, relocation site | Shelter capacity (people) | Camp staff / volunteers |
| Health facility | Hospital, health centre, clinic, dispensary, health post | Catchment population | Health workers |
| Market | Daily, weekly | Traders and visitors per day | Market staff |
| Place of worship | Church, mosque | Congregation size | Leaders / staff |
| Community hall | Community hall, community or youth centre | Hall capacity (people) | Caretakers |
| Water point | Borehole, protected well, kiosk, communal tap | People served | Caretakers |

Facilities are points (WGS84, EPSG:4326). Each has a type, an optional official code (e.g. EMIS for schools, MHFR for health facilities), a district, contact details, an optional photo and free-text notes.

## 4. Indicators and weights

### 4.1 Core checklist (all facility types)

| Domain | Indicator | Type | Weight |
|---|---|---|---|
| Planning and governance | Emergency plan | yes/no | 12 |
| Planning and governance | Emergency contacts | yes/no | 8 |
| Evacuation | Evacuation route | yes/no | 10 |
| Evacuation | Evacuation signage | yes/no | 5 |
| Evacuation | Safe assembly point | yes/no | 10 |
| Training and drills | Disaster drill conducted | yes/no | 12 |
| Training and drills | Staff trained | % (0–100) | 12 |
| Warning and communication | Early warning mechanism | yes/no | 12 |
| Response equipment | First aid kit | yes/no | 10 |
| Response equipment | Fire extinguisher | yes/no | 9 |
| | **Core total** | | **100** |

**Weight rationale.** Items that change the behaviour of everyone on site carry the most weight (12 each): plans, drills, training and early warning. Physical evacuation elements and first aid carry medium weight (10). Signage and contact lists are cheap supporting measures (5–8).

### 4.2 Type-specific items and overrides

A type can **add** items, **relabel** a core item (for example "Teachers trained" for schools) or **switch off** a core item that does not apply (weight 0).

| Type | Added items (weight) | Switched off | Total weight |
|---|---|---|---|
| School | Learners taught flood and disaster safety (8) | none | 108 |
| Evacuation centre | Safe water and sanitation (10); food and relief items in stock (8); accessible for elderly and disabled people (6); lighting or backup power (6) | none | 130 |
| Health facility | Backup power / generator (10); emergency medicines and supplies (10); ambulance or referral transport (8); critical services above flood level (8) | none | 136 |
| Market | Working drainage (10); clear access and exit lanes (8); market disaster committee (8) | none | 126 |
| Place of worship | Ready to host evacuees (8); safe water and sanitation (8) | none | 116 |
| Community hall | Ready to host evacuees (8); safe water and sanitation (8) | none | 116 |
| Water point | Raised / protected from floodwater (12); water quality tested after floods (10); active water point committee (8); spare parts / repair arrangement (6) | Evacuation route, signage, assembly point, first aid kit, fire extinguisher | 92 |

**Comparability across types.** Because every SPI is a percentage of its own checklist, scores share the same 0–100 scale and class thresholds. The ten core items are measured the same way for every type, so cross-type statistics (Section 11) use the core items only, and type-specific items are analysed within each type.

**Important caveat.** All weights are expert-judgement defaults, not empirically calibrated values. Before the index informs funding or planning decisions, they should be validated with a Delphi round or AHP pairwise comparison. Panellists should include DoDMA, district councils (DoDMA desk officers and district education and health offices), the Ministries of Education and Health, facility managers and NGO partners. Weights are stored as data in the `indicator_weights` table, so they can be changed without touching code.

## 5. Calculation

Each yes/no item scores 1 or 0; percentage items score as a fraction (60% = 0.60). For facility type *t*, using only items with weight > 0:

```
SPI(t) = 100 × Σ(weight_i × score_i) / Σ(weight_i)
```

**Worked example 1: school.** Sample School A meets: emergency plan 12, contacts 8, route 10, assembly point 10, drill 12, early warning 12, first aid 10 (= 74). Teachers trained: 12 × 0.60 = 7.2. Signage, extinguisher and learner awareness: 0.
SPI = 100 × 81.2 / 108 = **75.2% (moderate)**. With equal weights the same school scores 69.1%. Both are moderate, but the gap shows the weights matter, which is why sensitivity testing is part of the validation (Section 11).

**Worked example 2: health facility.** Sample District Hospital meets all core items except 35% of staff untrained (core = 88 + 12 × 0.65 = 95.8), plus backup power 10, emergency stock 10 and referral transport 8 (= 28). Critical services are not above flood level.
SPI = 100 × 123.8 / 136 = **91.0% (high)**.

Only the most recent assessment of each facility feeds the map. Earlier assessments are kept for trend analysis.

## 6. Classes

| SPI | Class | Map colour |
|---|---|---|
| 80–100 | High preparedness | Green |
| 60–79.9 | Moderate | Yellow |
| below 60 | Low | Red |
| none | Not yet assessed | Grey |

An assessment older than **180 days** is flagged as "needs assessment", so the map does not rely on stale data.

## 7. Risk Priority Score (RPS)

SPI says how prepared a facility is, not where help is most urgent. The RPS combines it with spatial layers:

```
H = flood hazard level at the facility / 3                       (0, 0.33, 0.67, 1)
V = 1 − SPI / 100                                                (preparedness gap)
E = people served / maximum people served among facilities of the same type   (exposure)
A = 1 + 0.5 × min(distance to road, 10 km) / 10 km               (accessibility penalty, 1.0–1.5)

RPS = 100 × H × V × E × A / 1.5
```

- **Exposure is relative within each type.** Without this, a district hospital's catchment (tens of thousands of people) would push every school's exposure towards zero.
- **Facilities outside any hazard zone** get RPS = 0 for that hazard.
- **Further hazards** (drought, strong winds, landslides) can be added as separate layers and combined by maximum or weighted sum.
- **RPS is a ranking heuristic.** Its multiplicative form and accessibility factor should be reviewed with stakeholders.

## 8. Data collection and governance (crowdsourced with verification)

1. **Registration.** Anyone responsible for a facility (head teacher, health facility in-charge, market or water point committee member, camp manager) creates an account with name, phone, email and organisation or role. They either pick their facility from the map list or propose a new one with its location (GPS or a pin on the map).
2. **Verification.** New accounts are **pending** and cannot change any data. An administrator checks the person, for example by phone, and activates or rejects the request. A proposed facility appears on the public map only after activation. The administrator can also link the request to an existing facility instead.
3. **Maintenance.**
   - **Facility managers:** update only their own facility (people served, staff, contact details, location, photo, notes) and submit preparedness assessments.
   - **Administrators:** can edit every facility and manage accounts (activate, disable, reset passwords).
4. **Audit trail.** Every assessment stores the assessor, assessment date, the submitting account and a timestamp, and the date a facility's information was last edited is recorded too. The dashboard shows recent activity to administrators.
5. **Crowdsourced flood history.** Anyone, signed in or not, can record a flood that **has already happened**: location (GPS or map pin), date, event name (for example "Cyclone Freddy, March 2023"), the maximum water depth on a four-step body scale (ankle, knee, waist, above the waist), what was affected, the SafeCom facility that was flooded (if any), an optional photo and optional contact details. Records are **pending** until an administrator confirms them (for example by calling the person, a nearby facility or the district office); only confirmed records are public. Records from administrators are confirmed on entry. Anonymous submissions are rate-limited and screened with a hidden honeypot field. Flood history is used for planning and for checking the hazard map (Section 10.6), **not** for warnings.
6. **Freshness.** Public maps refresh automatically every 30 seconds. Facilities whose last assessment is more than 180 days old, or that have never been assessed, appear in a "Needs assessment" list.

## 9. Spatial representation

- **Facility layer:** points showing a type icon, ringed by SPI class colour (or by RPS), optionally sized by people served. Users can filter by type, class and flood-zone status.
- **Hazard layer:** flood hazard zones shaded by level 1–3.
- **Overlay logic:** hazard level is attached to each facility with a PostGIS `ST_Intersects` point-in-polygon test, recalculated whenever a facility moves.
- **Accessibility:** distance from each facility to the nearest road (imported road network, optionally excluding tracks and footpaths) and to the nearest health facility (the health facilities in SafeCom) is calculated in PostGIS as the geodesic distance (`ST_Distance` on geography, nearest candidate found with a KNN index search). It is recalculated after every import of facilities or roads.
- **Administrative units:** administrators upload district and Traditional Authority polygons (zipped shapefile in any projection with a `.prj`, or GeoJSON). Each facility's TA is assigned automatically with a point-in-polygon join in the `facility_status` view, and district polygons are shaded by mean SPI.
- **Basemaps:** OpenStreetMap standard and Humanitarian (HOT) styles. No commercial keys are required.
- **Descriptive outputs** (decision-support methods are in Section 10):
  - Dashboard totals and mean SPI.
  - People depending on low-SPI facilities in medium or high flood zones.
  - SPI by facility type and by district.
  - The five facilities with the highest RPS.
  - The "needs assessment" list.
  - SPI trend per facility.
  - CSV export for R, Python, Excel or QGIS.

## 10. Decision-support methods

The system moves from describing facilities to supporting five decisions: **where to act first, what to fund, what happens in a flood, which areas need programmes, and whether plans are carried out.** All calculations use the same SPI and RPS definitions as Sections 5 and 7.

### 10.1 Priority worklist and gap value

For facility *f* with checklist weights *wᵢ* and current item scores *sᵢ* ∈ [0, 1], the **SPI gain** from closing item *i* is

```
gainᵢ = 100 × wᵢ × (1 − sᵢ) / Σ w
```

The worklist ranks assessed facilities by RPS (ties broken by SPI gap in flood zones) and lists each facility's three items with the largest gain. Facilities in flood zones with **no assessment** are listed separately as "assess first", because their risk cannot be scored.

### 10.2 What-if simulation

A user selects a set of improvements *F* (for percentage items, a target level). The projected SPI, class and RPS are recalculated with the same formulas, and the indicative cost is

```
cost(F) = Σ_{i∈F} cᵢ × (s'ᵢ − sᵢ)
```

where *cᵢ* is the unit cost of fully closing item *i* and *s'ᵢ* the target score. Selected improvements can be saved as tracked actions (Section 10.6).

### 10.3 Budget allocation (cost-effectiveness)

Each open gap *i* at facility *f* is given a **benefit**

```
benefitᵢf = gainᵢf × X(hf) × (0.5 + 0.5 × Ef)
X(h) = 0.25, 0.50, 0.75, 1.00 for flood level h = 0, 1, 2, 3
Ef = people served / maximum people served for the facility type   (as in the RPS)
```

Gaps are sorted by **benefit per kwacha** (benefitᵢf / costᵢf) and selected greedily until the budget *B* is exhausted. This is the standard ratio heuristic for the 0/1 knapsack problem: it is transparent and near-optimal when individual costs are small relative to *B*. Outputs are the selected actions, facilities improved, people served by them, mean SPI change and the number of facilities leaving the Low class.

**Comparison of allocation strategies.** To show what risk-based allocation adds, the same budget *B* is also allocated by three common alternatives, and all four are reported side by side (Priorities → Budget planner):

| Strategy | Rule |
|---|---|
| SafeCom risk-based | Gaps across all facilities in order of benefit per kwacha (above) |
| Worst prepared first | Facilities in order of lowest SPI, one facility at a time |
| Largest facilities first | Facilities in order of most people served, one facility at a time |
| Spread evenly | Round robin: in each round every facility funds its next gap, until no further gap fits |

For a fair comparison every strategy uses the same gaps, unit costs and SPI gains, and funds the gaps *within* a facility in the same order (best value per kwacha first); a gap that no longer fits in the remaining budget is skipped. Only the order in which facilities and gaps are funded differs. Each plan is evaluated with the same indicators:

- facilities improved, and facilities moving out of the Low class (SPI < 60);
- **people no longer at risk:** people served by facilities in medium or high flood zones (*h* ≥ 2) that move out of the Low class (the "people at risk" measure used in the district statistics);
- **risk reduced:** Σ (RPS before − RPS after) over the funded facilities;
- share of the budget spent at facilities in medium or high flood zones;
- **cost per person no longer at risk** = money spent / people no longer at risk.

Results depend on the unit costs and on the assessment data, so the comparison should be repeated with district prices and reported for several budget levels (for example MK 1M, 5M and 20M).

**Unit costs** (MWK) are indicative planning figures stored in `indicator_weights.cost_mwk` and editable by administrators. They should be replaced with district procurement prices, and the allocation re-run as a sensitivity check (for example ±30% on all costs).

**Cost sources.** Each unit cost records where the price comes from (`cost_source`, for example a district quote, an NGO price list or a procurement record) and the date of the price (`cost_date`). A cost with no source is treated as indicative; a price older than two years is flagged for checking. The budget planner reports how many of the items in a plan have a recorded source, and the exported plan lists the source and date of every cost, so each budget figure in a report can be traced to a price.

### 10.4 Flood scenario analysis

A flood extent *Z* is defined in one of four ways: (a) mapped hazard zones at or above a chosen level; (b) a polygon drawn by the user; (c) a circle of radius *r* around a point; (d) buffers of radius *r* around confirmed flood history records, either all records or one named past event (for example re-running Cyclone Freddy against today's facilities and shelters). Then:

- **Affected facilities**: point-in-polygon test against *Z*.
- **Shelters**: facilities with a stated shelter capacity *Kf* (schools, evacuation centres, places of worship, community halls). Shelters inside *Z* are lost; those outside are safe.
- **Nearest safe shelter** for each affected facility, by great-circle (haversine) distance. Shelters within a maximum distance *D* (default 10 km) of any affected facility count as **reachable**.
- **Shelter balance** = Σ *Kf* of reachable safe shelters − *P*, where *P* is the number of people needing shelter. *P* defaults to the people served by affected water points (a proxy for the resident population) and should be replaced by official DoDMA / Initial Rapid Assessment figures when available.

### 10.5 Spatial patterns

- **District comparison:** mean SPI, share of facilities not assessed, and people at risk (people served by low-SPI facilities in medium/high flood zones), shown as a choropleth on uploaded district boundaries (or proportional circles if none are loaded).
- **Gap heatmap:** for each district *d* and core item *i*, the share of assessed facilities lacking the item (percentage items: below 50%). Widespread gaps suit district-wide programmes; isolated gaps suit facility-level support.
- **Hotspot analysis (Getis-Ord Gi\*):** for each assessed facility, with binary weights *wᵢⱼ* = 1 if *j* is within a fixed distance band (10, 25, 50 or 100 km, self included):

```
Gi* = (Σⱼ wᵢⱼ xⱼ − x̄ Σⱼ wᵢⱼ) / ( S × √[(n Σⱼ wᵢⱼ² − (Σⱼ wᵢⱼ)²) / (n − 1)] )
```

where *xⱼ* is SPI, *x̄* and *S* the mean and standard deviation over all *n* facilities. |z| ≥ 1.645, 1.96 and 2.576 mark clusters at 90%, 95% and 99% confidence. Negative z = **cluster of low preparedness**. Results are indicative below about 30 assessed facilities, and band choice should be justified (for example, typical district radius) and tested for sensitivity.

### 10.6 Flood history, hazard-map check and action tracking

- **Facility flood history:** a facility has a flood history if a confirmed record is linked to it or lies within 500 m of it. The count, date of the last flood and maximum depth are shown on the facility, in the worklist ("flooded before") and in district statistics. This is evidence of past exposure; it does not change the SPI or RPS formulas.
- **Hazard-map check (validation of the flood layer):** confirmed records are tested against the mapped flood zones (point-in-polygon). Two disagreements are reported: (1) the share of records that fall **outside** every mapped zone, and (2) facilities with a flood history that are mapped as **outside** flood zones, whose RPS is therefore 0. Both indicate where the hazard layer is incomplete and should be revised, and the share of records inside mapped zones can be reported as a simple agreement measure between the hazard map and observed floods.
- **Action tracker:** each action records facility, linked checklist item, responsible person or organisation, due date, status (to do, in progress, done), cost and completion date. Overdue = not done after the due date. Indicators for the evaluation: share of planned actions completed on time, committed vs completed cost, and SPI change at re-assessment after actions are completed.
- **District brief:** a printable summary per district (or national) generated from the same data: key messages, top 10 priority facilities, most common gaps, SPI by type, flood exposure and shelter places, quarterly SPI trend and action plan status, for District Civil Protection Committee meetings.

### 10.7 GIS spatial analysis tools (Analysis → GIS tools)

The tools follow the standard vector analysis operations (measurement, retrieval, classification, overlay and neighbourhood) and run in PostGIS on the layers in the database: facilities by type, roads, flood hazard zones, districts, TAs, confirmed flood records and uploaded layers (rivers, settlements, land use, population). Distances, lengths and areas are geodesic (PostGIS `geography`, WGS 84 ellipsoid) unless stated.

| Tool | Operation | Implementation |
|---|---|---|
| Measure | Length, area, perimeter of a drawn shape or a layer; bounding box | `ST_Length`, `ST_Area`, `ST_Perimeter` on geography; `ST_Extent` |
| Select | Selection by attribute (=, ≠, <, ≤, >, ≥, contains; AND / OR / NOT) and by topology: inside, intersecting, adjacent, outside, within / farther than a distance | `ST_Within`, `ST_Intersects`, `ST_Touches`, `ST_DWithin` (geography) |
| Classify | Natural breaks (Jenks), quantile or equal interval into 2–5 classes, optionally dissolving polygons of the same class | Breaks computed on the values; `ST_Union` per class |
| Overlay | Intersect (attributes of both layers), clip, erase with a polygon layer; dissolve by a field | `ST_Intersection`, `ST_Difference`, `ST_Union` |
| Buffer | Zoned buffers (e.g. 1, 2, 5 km), merged or per feature; counts and sums of another layer inside | Buffer in UTM zone 36S (EPSG:32736), metres; points: distance to nearest source ≤ buffer distance; polygons: area-weighted share |
| Thiessen | Area closest to each facility, clipped to the study area; people or features in each polygon | `ST_VoronoiPolygons` (Delaunay triangulation) in EPSG:32736, clipped to district boundaries |
| Nearest | Minimal distance from each feature to the nearest feature of another layer | KNN (`<->`) candidates, then geodesic `ST_Distance` |

**Community flood risk (classification preset):** for each feature, score = 100 × (0.5 × *H*/3 + 0.25 × min(*D*ₕ, 10)/10 + 0.25 × min(*D*ᵣ, 10)/10), where *H* is the highest flood hazard level (0–3) the feature intersects, *D*ₕ the distance to the nearest health facility (km) and *D*ᵣ the distance to the nearest road (km); missing layers drop their term. The weights are a transparent default for ranking and should be agreed with the District Civil Protection Committee or tested for sensitivity.

**Population estimates:** when the counted layer is a polygon layer with population (e.g. TAs), the population inside a buffer or Thiessen polygon is estimated by areal weighting (population × share of the polygon's area inside), which assumes people are spread evenly within each polygon. Point layers (villages with population) give direct sums.

**Ask the map:** a question is turned into one of the tools with its settings (by keyword rules, or by Claude when an API key is configured), then the same tool runs on the database; the settings used are shown so they can be checked and changed. If a needed layer is missing the system says which layer and where to upload it, rather than estimating.

### 10.8 Weight sensitivity analysis (Analysis → Sensitivity)

The checklist weights (section 5) and the road-distance coefficient in the RPS (0.5, section 7) are expert choices, so the stability of the results is tested before they are used.

- **Monte Carlo test.** In each of *R* = 200 runs, every checklist weight *wᵢ* (separately for each facility type) and the road coefficient are multiplied by an independent random factor drawn uniformly from [1 − δ, 1 + δ], with δ = 10%, 20% or 30%. SPI, class, RPS and the priority order (as in the worklist: RPS first, then low SPI in flood zones) are recalculated for every assessed facility. A fixed random seed makes each test repeatable.
- **Indicators reported:**
  - *top-N retention*: the share of the baseline top *N* facilities (N = 10, 20 or 50) that are still in the top *N* (mean, minimum and 5th percentile over the runs);
  - *class change*: the share of facilities whose preparedness class differs from the baseline (mean over the runs);
  - *rank correlation*: Spearman's ρ between baseline and perturbed priority scores for facilities in flood zones;
  - for each baseline top-*N* facility, the share of runs in which it stays in the top *N* (≥ 95% = a robust priority).
- **One-at-a-time test.** Each weight, and the road coefficient, is raised and lowered by δ on its own. The resulting top-*N* retention, number of class changes and mean absolute SPI change rank the weights by influence, showing which ones most need agreement with stakeholders.
- **Interpretation.** Mean top-*N* retention ≥ 80% is reported as robust, 60–80% as moderately sensitive and below 60% as sensitive. Class cut-offs (60 and 80) are not varied. The test should be run on the case-study data and reported for δ = 10%, 20% and 30%.

## 11. Validation plan

1. **Internal consistency:** Cronbach's alpha on the 10 core items, for all facilities and per type with enough cases (`analysis/spi_analysis.py`).
2. **Weight sensitivity:**
   - Run the in-app test (section 10.8) at ±10%, ±20% and ±30%, and report top-*N* retention, Spearman rank correlation and the share of facilities that change class.
   - In addition, compare expert weights with equal weights.
3. **Inter-rater reliability:**
   - A second assessor independently re-assesses a random sample of about 10% of facilities, stratified by type.
   - Report agreement per indicator (Cohen's kappa) and for SPI (intraclass correlation).
4. **Self-report bias:**
   - Compare manager-submitted assessments with the independent re-assessments.
   - A systematic upward difference would indicate optimistic self-reporting and may justify periodic verification visits or photo evidence for key items.
5. **Face validity:** review rankings and maps with DoDMA, district councils and sector officers.
6. **Usability and usefulness (built in: Admin → Evaluation).** Pilot users answer an in-app questionnaire, reached from "Give feedback" or a shared link (`#feedback`, no account needed):
   - **System Usability Scale** (Brooke, 1996): 10 statements on a 1–5 scale, with "the system" replaced by "SafeCom". Score = 2.5 × [Σ(odd items − 1) + Σ(5 − even items)], range 0–100. Results are reported as mean, SD and median, and against the usual benchmark of 68 (average); ≥ 80.3 is excellent (grade A), 68–80.3 good, 51–68 below average and < 51 poor (Sauro and Lewis grading).
   - **Decision usefulness:** six statements on a 1–5 scale (prioritising facilities, the budget planner, flood information, the district brief, trust in the information, intention to use in regular planning), reported as means and the share agreeing (4–5).
   - Respondent group and district (optional), and two open questions (most useful; to improve), for thematic analysis.
   - Answers are stored without names; the account role is kept so administrators' own tests can be excluded.
7. **Use and participation (built in).** SafeCom records which page or tab is opened (at most once a minute per page) with the account role, never what is typed. The Evaluation page reports page views and distinct users by page and by week for a chosen period, alongside assessments, facilities assessed, facility updates, actions created and completed (including those from budget plans), flood records and new accounts. Also track activation time and the share of facilities assessed within 180 days, by district and type.

## 12. Limitations

- Weights are expert defaults until validated (Section 4).
- Self-reported data may be optimistic. Verification (Sections 8 and 11) reduces but does not remove this.
- Yes/no indicators record whether something exists, not its quality (for example, an emergency plan that is out of date).
- Flood layers in the sample database are coarse placeholders and must be replaced with official hazard maps.
- Exposure uses people served, not the number present at the moment a hazard strikes (for example, school hours or market days).
- Flood scenarios use straight-line distance and do not yet model road networks, cut bridges or the time of day.
- Unit costs and the budget heuristic are planning aids; actual costs vary by location and contractor.
- Flood history depends on who records floods (phone and data access, memory of older events) and on administrator confirmation; areas with no records are not necessarily flood-free.
- SafeCom is not an early warning system and must not be used to warn people about current floods (Section 1).
- Participation depends on internet access and digital literacy. Administrators can enter data on behalf of facilities to reduce this bias.

## 13. Data sources (to replace the sample data)

| Layer | Source |
|---|---|
| Schools, learners, teachers | Ministry of Education EMIS |
| Health facilities | Ministry of Health facility register (MHFR) |
| Markets, places of worship, community halls, water points | District councils, water point inventories, OpenStreetMap, field GPS survey |
| Evacuation centres | DoDMA and district civil protection committees |
| Flood hazard | DoDMA, Department of Surveys, MASDAP, or global flood hazard products clipped to Malawi |
| Districts and Traditional Authorities | National Statistical Office / Department of Surveys boundaries (also on HDX) |
| Roads | Roads Authority, OpenStreetMap |
| Population | NSO census, WorldPop |

The seed data in `database/seed.sql` is **fictional sample data** for testing the system only.

## 14. System implementation (summary)

- **Frontend:** React + Leaflet (OpenStreetMap tiles), hosted on Firebase Hosting (`safecom-malawi.web.app`).
- **API:** Node/Express on Render.
- **Database:** PostgreSQL/PostGIS on Supabase, with Supabase Auth for accounts and Supabase Storage for facility photos.
- **Implementation of the methods above:**
  - The checklist and weights live in `indicator_weights`.
  - The SPI is computed in the database by `compute_spi(answers, facility_type)`.
  - The `facility_status` view joins each facility's latest assessment, its hazard level, its class and its RPS.
- **Statistics:** `analysis/spi_analysis.py`.
