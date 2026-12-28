# Kampüs nabzı

Finds the place and hour that bring the most students to an event at Atatürk University, and plans where a stand should be during the day. Hackathon prototype: the map, the engineering timetables, the academic calendar and some capacities are real, attendance numbers are estimates.

## Run

The website: https://poyrazk.github.io/kampus-nabzi/. Its code is in `web/` (see [web/README.md](web/README.md)), and every push to `main` that passes the tests puts it online (`.github/workflows/pages.yml`).

The older page has the same advice and needs nothing: open `index.html` in a browser, no install, no server and no internet (only the fonts come from the web). It is also online at https://poyrazk.github.io/kampus-nabzi/old/.

Tests: `node --test tests/*.test.mjs` (about a minute). `tests/sense.test.mjs` tries every kind of event with every audience and fails when a number makes no sense.

## Files

| File | What it holds |
| --- | --- |
| `model.js` | Every assumption: student types, faculties, venues, stops, calendar, matches. Change numbers here. |
| `engine.js` | The calculations. No page code, so it can move to a server later. |
| `pool.js`, `worker.js` | Run the calculations on the other cores, so that the page never gets stuck. See Speed. |
| `crowd.js` | The live map's day: every student as a dot with a plan of their own. No page code. |
| `web/` | The website. It uses the calculation files here unchanged. |
| `app.js`, `index.html` | The older page. The first tab checks a date the organiser already has. |
| `pdf.js` | Turns the one-page plan into a PDF file, without a library. |
| `timetable.js` | 20 official weekly timetables of the Engineering Faculty (10 departments, autumn and spring), made by `tools/read-timetables.py`. Can hold other faculties too. |
| `campus-map.js` | Buildings and walking network, made by `tools/build-map.py` from OpenStreetMap. |

## Students and timetables

22 schools with 42,052 students: 19 faculties and 3 vocational schools (MYO).

- *Size*: the university had 36,995 undergraduates and 14,076 vocational students in face-to-face education in June 2025 ([accreditation report, p. 3](https://backend.deqar.eu/reports/THEQC/20250729_0823-atat%C3%BCr%C3%BCniIAP2025.pdf)). Only the size of engineering (3,402) is published. The other 21 are shared out by the places filled in the 2024 entrance exam, so each one is an estimate. Postgraduates and the schools in other towns are left out.
- *Years of study*: six in medicine, five in dentistry, pharmacy and veterinary medicine, two in the vocational schools, four elsewhere (`yil`).
- *Dorms*: the dorms have a fixed number of beds, so more students means more who live in the city: 32% live in the dorms by the campus, 68% come from the city (`homes`).
- *Timetables*: engineering has the published ones. The others could not be reached, so each class gets a week that is typical for its subject and year (`ders` in `model.js`): how many days are lectures, half days, laboratory, studio, clinic, practice in town, or free. Medicine has about 30 class hours a week, most lecture faculties 18 to 20, like the published engineering ones (19). The days are shuffled and get their hours at random, with noon classes and a lighter Friday as in engineering. Every trial draws them again, so no advice rests on one made-up week. The "Ders saatleri" tab shows every school and says which ones are estimates.

The results of measurements quoted below (such as "in 34 events") were taken before the six newest schools were added, with 30,402 students, and before the rules in the next section, unless they say otherwise.

## Numbers that make sense

All of these are guesses in `model.js`, and they move in the trials like every other guess.

- *Size of an event* (`kitle`, `drawOf`): an event for a small group draws a larger share of it, one for everybody a smaller share. A concert for the whole campus gets about 480 people, a play 300, a career talk for one department about 45. When fewer than 15 people would come, the page says so and offers a wider audience (`widen`).
- *Halls* (`dolu`, `roomy`, `snug`): people in a nearly empty hall count for less, so a small group gets a small room. Ten small rooms were added for this. Nobody publishes a list, so their places and sizes are typical ones. Squares have no seats and never look that empty (`meydan`).
- *Usual hours* (`saat.olagan`, `usual`): every kind of event has its usual hours, for example 18:30 to 20:30 for a play. Another hour must be clearly better to be advised, 10% for every hour it is away, 25% at most.
- *Life outside class* (`gezi`, `outings`): in the evening, at weekends and in exam weeks students go to the library, the dining hall, a café or into town. On a class day the library holds up to about 2,100 of its 2,600 seats, and about 10,000 meals are eaten in four dining halls. Only the place of the main one is known (`hubs`).
- *Who passes a spot* (`differentPeople`): every student counts once per shift, however often they walk by.

## How it works

**Event:** for each group of students (faculty, department, year)

`students in Erzurum that day × not in class × not busy with exams or a project × near the venue × interest of their student types × not at a rival match or concert × not at another club's event`

then weather, iftar, Friday prayer, late finish, ticket and venue capacity.

**The hour** (`ownHour`, `moodOf` in `engine.js`, `saat` in `model.js`): each class of students is judged by its own timetable that day and the next:

- An evening event (`aksam` above 0: cinema, concert, theatre) waits until the classes of the audience are over and the evening comes. A daytime event (`aksam` below 0: seminar, career, club stand) fades after working hours. Food goes with meal times.
- The usual hours of each kind of event count as well, see above.
- Someone without an earlier class does not come easily before 10:30, or 11:30 on a day off. More than four class hours that day make students tired. An event that takes the only lunch break loses people. A late end loses those who have a class at nine or earlier the next morning, so Friday night differs from Wednesday night.
- `aksam` is one number per event type and `saat` holds the shared ones. They are guesses. They replace sixty guesses, six hours for each of ten types, and give nearly the same picture on a normal Wednesday.
- The own date tab shows the other hours of the same day and names what costs people at the chosen hour (`hourCost`).

**Midterm weeks** (`vize` in `model.js`, `sitting` in `engine.js`): every faculty has its own week, medicine and dentistry have committee exams every few weeks. In that week a faculty has no classes, about 40% of its free time, and only students with an exam come to campus. The dates are estimates; the "Takvim" tab lets the organiser set or confirm them. A week nobody confirmed is one week earlier or later in 30% of the trials, so the advice keeps some distance from it.

**Project deadlines** (`odev` in `model.js`, `tasks`, `dues` in `engine.js`): every faculty has up to two weeks in which most of its projects and homework are due. In the days before a deadline its students have less free time, most in architecture and fine arts (up to 65% and 50% less), little in medicine and law, which have exams instead. In a midterm week only the midterms count. All weeks and shares are estimates; the "Takvim" tab lets the organiser set or confirm the weeks. A week nobody confirmed is one week earlier or later in 50% of the trials. Measured in the model itself, in trials the planner had not seen:

- *Events for the whole campus*: promises were 4% too high without the deadlines. The advice brings about as many people as before, because faculties are busy in different weeks.
- *Events for one faculty near its deadlines*: promises were 15% too high. Knowing the weeks brings 3% more people while they are guesses and 9% more once they are confirmed (12% for engineering).

**What to confirm first** (`askFirst`, `questions`, `askHours`, `given` in `engine.js`, `sor` in `model.js`): for every event the page names up to two guesses that one question to the right person would settle, and what to do for each answer.

- *Weeks*: the midterm or deadline week of a faculty that makes up at least 10% of the audience. *Days*: calendar entries with a made-up date (derbies, the concert, the career fair, the festival). Each has three answers: as guessed, earlier, later. For every answer the best plan is searched again as if that answer were known.
- *Hours* (`askHours`): only engineering has published timetables here. For an event for another faculty the page picks up to three good hours and says: ask which one has the fewest classes.
- In the own date tab a question also counts if an answer makes the change we advise unnecessary, for example when the concert turns out to be on another day.
- "Cevap bu" keeps the answer for every tab (`tarih`, `vize`, `odev`, `bos` in the saved state). Confirmed weeks and days no longer move in the trials, and the made-up timetables of a faculty are drawn until they fit what it said (`tellHours`). All answers can be changed in the "Takvim" tab.
- Entries with a made-up date are on another day in 30% of the trials (`sapma.tarih`): a match one day, a concert or a big campus day one week.
- Measured on 135 plans, in trials nobody had used: 78 plans had a question worth asking, and following the answer brought 11% more people on average there. The page had promised 5.2 more people per plan and it was 5.2. For whole-campus events a question rarely matters (1 to 4%).

**Days that help** (`iyi`, `iyilik` in `model.js`, `helps`, `fest`, `joins` in `engine.js`): most outside effects take people away, these bring some.

- *Theme days* (World Theatre Day, World Engineering Day, Hıdırellez and others; the dates are real): events on the same subject gain interest on the day itself, and a little less for up to three days around it.
- *Big campus days* (career fair, university festival; both are made-up examples, change them in the "Takvim" tab): they bring people to one place. An event on the same subject gains from that, and so does one that starts nearby after the festival ends. Any other event at the same hour loses people, and the place itself is taken. Their visitors also walk past stands.
- *The week after a faculty's midterms* (`rahat`): its students are freer for fun events.
- *The first warm weeks* (`bahar`): more people for open-air places, a few less for halls.

How much each one brings is a guess, so in the trials the gains move by up to 60% and in 40% of them the warm weeks come a week earlier or later. In 60 searches with other dates and events, leaving these days out changed the advice in 23 and cost more than 20% of the people in 8. In the shared week they raise the gain from planning together, because clubs that plan alone all pick the same good day.

**Time to announce** (`heard`, `noticeDays` in `engine.js`, `haber` in `model.js`): the usual turnout needs about two normal weeks of announcing. With fewer days, fewer people hear about it in time: about a quarter with one day, 60% with three, 85% with a week. Only class days count in full; weekends, exam weeks and holidays count little, because fewer students are on campus. Strong promotion is faster. The app takes today as the start unless another day is set. The date tab shows what each start day brings, and the plan page says when to start at the latest (`announceBy`). A stand is worth more when the notice is short, because fewer students know about the event yet. The speed is a guess.

**Shared week:** up to 12 events of different clubs are placed together. A student who likes several events picks one in proportion to interest: events in the same hour compete most (`rival.saat`), on the same day less, on the next day a little. The search starts from 31 different weeks, moves one event at a time, then tries to free halls that are taken. The comparison is strict: "separately" means every club already uses the single event planner and only lacks knowledge of the others' audiences. No club may lose more than 5% (`fair`). Events can be pinned to a fixed place and time. A plan that exists stays when an event is pinned or added, unless a new one brings more than 1% more (`yerinde`).

**One event list for every tab:** the events of the shared week, each where the joint plan puts it, count in the own date tab, the event planner, the one-page plan, the live campus and the calendar (`sc.camp` in `engine.js`). A hall that is taken is never recommended, with half an hour to change over, and the audience is shared by the same rule as in the shared week, so the number promised is the number that week gives. `toll` counts what a new event takes from the others. An event that is checked with exactly the type, audience, length, place and hour it has in the list is taken to be that event and does not compete with itself. The stand planner does not use the list: it looks at class traffic.

**Days without class:** on a normal day `yol.sehir` (45%) of the interested city students take the bus back for an event. On a day without any class of their own, the trip is only for the event and the share is `yol.bosgun` (30%). A weekend or holiday must also be 10% better than a weekday to be recommended (`haftaici`). All three are guesses.

**Stand:** each class start and end sends students along the shortest walking route to stops, dorms, the dining hall, the library and cafes. People on the way to class rarely stop, people leaving do. The plan then chooses, for each half hour, closed, unattended (poster and flyers) or staffed, and where, with a cost for each helper and each move.

- The plan is chosen like every other advice (`safeStand` in `engine.js`): the contacts of every place and half hour are the geometric mean of the 40 worlds that choose, and the 100 trials judge the plan. A staffed shift stays only if its helpers bring more than their price, on top of an empty table with flyers, in at least 70 of them. The page shows the middle number and a bad case.
- *Bad weather*: rain or a snow storm comes in its share of the trials, so the numbers already include it. The page also says what to do when it comes: keep the plan, open for some hours only, or wait for a better day of the next six.
- *Another day* (`betterDay`) is named when it brings at least 10 more contacts, is 10% better after the helpers are paid, and stays ahead in 70 trials.
- On 42 days and subjects, judged in 100 worlds that neither plan had seen, the plan from single estimates promised 8% too many contacts, this one 1% too few. After the helpers are paid both bring the same in the middle, but this one is 5% better in a bad case and needs 9% fewer helper hours.

**Stands that promote events** (`safeStands` in `engine.js`): for one event or a whole shared week, picks where and when a stand should open in the days before, and for which event. What a stand hour brings = students talked to × their interest in the event × free and nearby at that hour × `stant.davet` (share who then come), less for each day in between (`unutma`) and never more than the empty seats. **Who has already seen a stand** is tracked per class of students (300 of them) and per event: half of the passers-by (`alisk`) take the same way at the same hour every day, the others are any students of their class. Someone who has already walked past a stand of the event is worth 35% of a new face (`yine`). So a second day at the same spot brings about half, and the page says why it is not advised. Two sessions count as one event. There is one stand, at most 3 hours a day, with an hour to change place. The stands are chosen in the 40 worlds that choose, by the geometric mean of what they bring minus the helper hours, and judged in the 100 trials. A stand stays only if it brings at least 5 people in the middle trial and is worth its helper hours in at least 70 of them. An event whose hall fills by itself in more than 30% of the trials therefore gets none: the stand would often be wasted. `davet`, `unutma`, `alisk`, `yine` and the limits are estimates in `model.js`; the trials move them too.

**Who to announce to** (`announce` in `engine.js`, `tur` in `model.js`): the page names up to three faculties to visit before the event, when to go, why, and where to put up posters. A round is two helpers for two hours: posters at the doors and a few words in the classes.

- A round does a little more than strong promotion (`kazanc`), because students are asked in person. It works on the students it reaches: almost all of a small faculty, about 40% of the biggest one. So a small faculty that likes the subject can beat a big one.
- The time is the two hours in the week before with the most students in class. Later rounds count less, because people need time to hear about it.
- *Why*: free time, exams and projects, way to the hall, hour and interest of each faculty, each against the campus average (`profile`).
- *Posters*: the places outside the faculties where most of these students walk past (`boards`).
- The faculties are chosen in the 40 worlds that choose and judged in the 100 trials, by the rule for stands: worth the helper hours in at least 70. If none passes, the page says so and only names where to begin.

In 34 events, the three faculties named this way bring about 25% more people than the three biggest, the three nearest or the three most interested ones, and 3% more than the three that send the most people anyway. In 13 of the 34, no round was worth the helper hours. A round and a stand reach some of the same students, so their numbers must not be added.

**Own date** (`ownDate`, `trustOwn` in `engine.js`): the organiser enters a date, hour and hall. The search covers one week before and after.

- Cost: people at the best choice minus people at theirs. Every number on the page is the middle one of the 100 trials below.
- Why: one obstacle is taken away at a time (concert, classes, exam weeks, holiday, Friday prayer, small hall) and the event is counted again. Obstacles overlap, so they do not add up.
- Smallest change: the least effort that wins back three quarters of the loss. Moving the hour costs less than moving the day, and one change costs less than two. A change is only advised when it brings more people in at least 70 of the 100 trials.

**Live campus** (`crowd.js`): the day of `trips()` again, but student by student. One dot is 5 students (`canli.nokta`). Each gets a type, a home, a way to campus, breaks and a way back, drawn with the same shares as the engine, so the totals agree with the stand planner within a few percent. Lunch is up to a sixth lower because students who cannot walk there and back in the break stay where they are.

- An event takes as many students from each class as `attend` expects, first the keenest and nearest who have no class. The number shown is the middle one of the 100 trials, as in the own date tab.
- A match or concert in town takes the same share of the keen dorm students as a well promoted campus event would, times its `pull`.
- Students keep their identity from day to day: change the date, the snow or the event and only what that changes moves.
- Colours show where a dot is going, because eight type colours cannot be told apart at this size. "Öne çıkar" shows one student type or faculty alone.
- Dorm students who stay in are only counted. In the evening and at weekends some go to the library, the dining hall, a café or into town (`gezi`).

**One-page plan** ("Planı yazdır" in the own date tab, "Tek sayfalık planı yazdır" in the event tab): date, hour, hall, expected attendance, the days around it, reasons for and against, who comes, stand schedule and signature lines on one A4 page. If there is too much text, reasons in favour are left out first and reasons against always stay. Opened as a file, the page prints and saves a PDF. Inside claude.ai it only saves a PDF, because printing is blocked there. The PDF holds a picture of the page, so its text cannot be selected.

**Confidence check** (`trustEvent`, `trustWeek`, `safeStand` in `engine.js`): repeats the comparison in 100 worlds. In each one every estimate moves at random by up to the share in `sapma` (`model.js`), all at once, and the generated timetables are drawn again. Official data stays fixed.

- Event: in how many worlds is the advice the best choice or within 5% of it, and does it stay ahead when only the place, only the hour (by at least one hour) or only the day changes? The people range covers 8 of 10 worlds.
- Shared week: both week plans stay as they were advised. In how many worlds does the joint one still bring more people? The headline shows the middle gain of these worlds. The separate plan of an event is shown as its joint number minus the middle difference between the two plans in the same world, so events, totals and headline add up. The gain under today's estimates is usually larger, because the joint plan was chosen to be best under exactly those numbers.
- Stands that promote events: how many people does each stand bring in each world, on top of the ones before it? The headline is the middle one.
- Stand: does the day plan still beat two helpers in front of the dining hall per helper hour?

It shows how much the advice depends on the exact numbers. It does not prove the numbers: an effect missing from the model is missing from all 100 worlds. To save time, foot traffic past an event is not recalculated, only the share that joins changes.

The shared week shows the middle numbers of the 100 trials as well: every event, the totals, what the clashes cost and what the stands bring. An event has the same number in every tab. The planner itself promises that no club loses more than `fair` of its own plan by today's estimates; in the trials it can be a little more, so the page prints the largest loss it shows.

**The safest choice** (`planEvent`, `steady` in `engine.js`): the option with the highest single estimate often wins by a hair and falls behind when the estimates move. So every option within 15% of the highest estimate is tried in 40 more worlds (`sapma.sec`), and the one with the best geometric mean comes first: a bad world costs more than a good one brings. These 40 worlds are not the 100 that judge the choice afterwards, so the advice cannot flatter itself. The event tab shows the middle number of the 100 trials and a bad case (nine trials out of ten bring more), and says so when an option with a higher number was passed over. The date check uses the same rule for the best choice and the smallest change. The shared week does not: in 6 of 7 weeks tried, it chose the same plan either way.

**Best event length** (`lengths`, `fullness` in `engine.js`, `sure` in `model.js`): the page tries 1, 1.5, 2 and 3 hours, each with its own best hour and hall (for an own date the day and the hall stay). Every kind of event has a sensible minimum and a full length, for example 1 and 1.5 hours for a career talk, 1.5 and 2 for a play. A programme shorter than the full length loses 15% of the interest per missing hour, and the trials use half to twice that. Another length is advised when it brings at least 5 people and 8% more in at least 70 of the 100 trials. In 117 plans, on trials that no choice had used: two-hour talks, seminars and community events were told to change in 8 of 21 plans and gained 16% there; three-hour ones in 14 of 21, gaining 24%. Evening plays, concerts and films were never told to change in the event planner. A festival gets no advice, because people come and go. The minimums and the 15% are guesses.

**Lengths in the shared week** (`weekLengths` in `engine.js`): every sensible length of every event is tried while the other events stay, and chosen in the 40 worlds that choose. For the three most promising events the week is then planned again exactly as it will be after a click on "Dene", and both weeks are compared in the 100 trials. A change is shown when the whole week gains at least 5 people and 8% of that event's own audience, the week gains in at least 70 trials, and the event itself does not lose. Pinned events keep their day, hour and hall. In 24 weeks with different events, judged in trials that no choice had used, 19 had an event worth changing. The first advice was meant to bring 1,076 people in total and brought 1,062, on average 5.6% more for the week (from 1 to 13%). Most of them were career talks of two or three hours.

**Two sessions** (`second`, `trustSecond` in `engine.js`, `seans` in `model.js`): when the event wants at least 80% of its hall, the page looks for a second time in the same hall. Class by class, students who can come to only one session come to that one, those who can come to both pick one, and 70% of those who find it full go to the other. Having two times to choose from adds a little by itself: 5% of those who could come to both on the same day, 15% on another day. The second time is chosen in the same 40 worlds as every other choice and judged in the 100 trials. It is advised when the hall is too small in at least 40 of them, and the second session adds at least 40 people and 20% in at least 70. All these shares are estimates and move in the trials.

**Chance of bad weather** (`yagis` in `model.js`, `day` in `engine.js`): the number of days with rain or snow per month is official (MGM normals for Erzurum: 19 days in May, 7 in September). How often that spoils an event is an estimate: heavy rain at the hours of the event on 35% of those days, a snow storm on 20% of them in the cold months. That makes about 22% in May and 6 to 8% in winter. In the trials the bad weather comes in that share of the worlds, so the middle number, the bad case and every choice know about it; it comes to all days of a world at once, so that no date wins by luck. Outside the trials a place is worth less the more it would lose. An open-air place is therefore only advised when it is worth the risk.

**Backup plan** (`backup` in `engine.js`, `yedek` in `model.js`): for every event the page names the way out if something goes wrong, on the event tab, the date tab and the printed plan. Three risks: bad weather (a snow storm on days that are below 2 °C on average, otherwise heavy rain, which only matters in the open air), the hall is taken away, and a big match is set for that evening. A risk that costs less than 5% is not shown. The way out is the smallest change that is nearly as good as the best one: another hall at the same hour, then another hour that day, then the same hall one to seven days later (after a storm, from the second day). If the best way out is another day, the page also says what to do when the event cannot wait. A new day or hour must be announced again: half of the audience hears about it from the club at once, the others in the days that are left; a new hall alone only needs a sign on the old door. It is chosen in the same 40 worlds as every other choice and judged in the 100 trials: a change is advised if it beats staying in at least 70 of them and brings at least 10 people and 10% (hall), 15% (hour) or 25% (day) more. Decide three days before the event, or a week before for a match. A plan with two sessions sends everybody to the other session.

**Speed** (`pool.js`, `worker.js`): the page hands its calculations to up to four workers (two on a phone), each with its own copy of the engine. The checks of one plan run at the same time and appear in their usual order. When a choice changes, calculations nobody waits for any more are stopped, and finished answers are remembered. The answers are exactly the same as without workers. If the browser allows no workers, for example when `index.html` is opened as a file, the page does the work itself, a little at a time.

| On an M3 Pro, until everything is shown | Before | Now |
| --- | --- | --- |
| Own date | 1.6 s | 0.8 s |
| Best place and time for an event | 4.3 s | 0.8 s |
| Shared week | 5.6 s | 1.5 s |
| Stand planner | 1.0 s | 0.4 s |
| Longest time the page did not react | 1.2 s | under 0.1 s |

With the six newest schools there are 300 classes of students instead of 231. An own date or an event now takes 1.1 s, the shared week 2.0 s, the stand planner 0.4 s.

## Replace the estimates with real data

1. **Timetables**: engineering uses the faculty's published files, the newest that could be reached: 2024-2025, except Bilgisayar (spring 2022-2023, autumn 2023-2024) and Çevre autumn (2023-2024). Some of them are marked as drafts by the faculty. For this year, download the current files and run
   `python tools/read-timetables.py <folder> <list.txt> > timetable.js` (needs `openpyxl` and `xlrd`; the top of the script explains `list.txt`).
   One class can also be set by hand in `model.js`, weekday 1 = Monday: `timetable: { 'muh/Makine/3': { 1: [[9, 12], [13, 15]] } }`.
   For another faculty add its id from `model.js` as a sixth column in `list.txt` (`huk`, `iib`, ...). Its published classes then replace the made-up ones, year by year.
   Pages that publish them: [Hukuk](https://atauni.edu.tr/hukuk-fakultesi/ders-programlari/), [Tıp](https://atauni.edu.tr/tip-fakultesi/2025-2026-tip-fakultesi-ders-programlari-2/), [Sağlık Hizmetleri MYO](https://atauni.edu.tr/saglik-hizmetleri-meslek-yuksekokulu/ders-programlari/). The tool reads Excel files only, so a PDF has to be typed in by hand as above, with the key `faculty/class/year` (`'huk/1/3'`).
2. **Interest**: a short survey fills `types` and each faculty's `mix`.
3. **Foot traffic**: count people at 4 places for one day, compare with the stand screen, then adjust `attendClass`, `stant.dur` and the stop `pull` values.
4. **Venue capacities and bus stops**: in `venues` and `stops`. The competition shares in `rival` and the bus shares in `yol` are guesses too. Entries marked `tahmin` are guesses, `resmi` comes from the university.

## Known limits of the timetables

- Parallel groups (A, B) and electives count for the whole class, so later years look a little busier than they are.
- Saturday lectures of evening students and the Saturday chemistry labs are left out.
- The weeks of the other 21 schools are typical, not real: good for how many students are in class, not for the hour of one lecture.
- Yapay Zeka ve Veri has only a first-year timetable; years 2 and 3 are generated.
- How the 3,402 students split over departments is not published, so every department counts the same.

Map data © OpenStreetMap contributors, ODbL.
