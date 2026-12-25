title: Design traffic lights for a crossing
sum: Two roads, two lights, and one rule that must never break: only one road may drive. Write the plan as data, and check it before it runs.
words: traffic light signal controller intersection crossing phases green yellow red timing plan state pattern observer pedestrian emergency tick low level design
code: cross cross
---
A main road and a side road cross each other. The lights change in a fixed rhythm. The interviewer calls it "traffic signal control". The logic is short, but one mistake is dangerous: two green lights at once. So this question is about **safety by design**.

> ex: The script of a play|In a theatre nobody decides during the evening who comes on stage. There is a script: scene 1, Anna, five minutes. Scene 2, Ben, three minutes. The director checks the script **once, before** the first evening. After that, somebody only has to turn the pages. Our crossing gets a script too, and a page is called a **phase**.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} How many roads? | "Two, main and side. Maybe more later." | a map from road to light
{hot} What must never happen? | "Two roads may never drive at once." | check the plan at the start
{good} Are the times fixed? | "Every crossing has its own times." | seconds belong to the plan
{hot} Between green and green? | "Yellow, then a moment when all are red." | six phases, not two
{tcp} Who wants to know about changes? | "A screen in the city office." | listeners
{warm} Button for walkers, ambulance? | "Tell me how you would add them." | leave a place
::

## The plan as a picture
::lanes One round of 13 seconds
x: 0 s, 4 s, 6 s, 7 s, 10 s, 12 s, 13 s
lane Main :: 0-1 GREEN:ok; 1-2 YELLOW:warm; 2-6 RED:hot
lane Side :: 0-3 RED:hot; 3-4 GREEN:ok; 4-5 YELLOW:warm; 5-6 RED:hot
::

(The times here are short, so that you can follow them. Real green phases last 20 to 60 seconds.)

Read the picture from left to right: six columns, six phases. In two of them **all** are red. This moment is for the car that drove in late, during yellow.

## Name: states or a list?
Many answers use the [State](state.html) pattern: a class `MainGreen` knows that `MainYellow` comes next. That is not wrong. But ask: do the phases **behave** differently? No. All do the same: show some lights for some seconds. Only the *data* is different. Then a list is enough.

::stack Classes or data?
cols: | a class for each state | a list of phases
{tcp} Good when | each state reacts differently to events | each state only shows something and waits
{tcp} New crossing with other times | new classes or many parameters | another list
{good} Can I check the plan? | hard, the order is spread over classes | easy, walk through the list
::

## Draw
::uml The crossing and its script
Crossing:hl@0,0.3 | - plan: List | - now: int | - left: int | + tick() | + light(road): Light
record Phase:new@1.8,0 | + seconds: int | + lights: Map of road to Light
enum Light@3.4,0 | GREEN | YELLOW | RED
interface Listener:new@1.8,1.2 | + changed(time, phase)
CityScreen@3.4,1.2
Crossing *--> 2..* Phase: plan
Phase --> 1..* Light
Crossing --> 0..* Listener: tells
CityScreen ..|> Listener
::

**Where is the safety rule?** In the constructor of `Crossing`. It walks through the plan once and refuses it if anything is wrong. So a dangerous crossing cannot even be built. Three checks are enough:

::stack Three checks before the first second
cols: check | a plan that is refused
{hot} At most one road is not red | main GREEN and side YELLOW in the same phase
{hot} Each light changes in the right order | main from GREEN straight to RED
{warm} Every phase takes time | a phase with 0 seconds
::

::state The only allowed way for one light
s:start@0,0 | RED:bad@1,0 | GREEN:ok@2.4,0 | YELLOW@3.8,0
s > RED
RED > GREEN
GREEN > YELLOW
YELLOW > RED
::

## Write
```java
import java.util.*;

enum Light {
    RED, GREEN, YELLOW;
    boolean mayBecome(Light next) {                       // stay, or the next in the row
        return next == this || next == values()[(ordinal() + 1) % 3];
    }
}
record Phase(int seconds, Map<String, Light> lights) {
    static Phase of(int seconds, Light main, Light side) {
        return new Phase(seconds, Map.of("main", main, "side", side));
    }
}

interface Listener { void changed(int time, Phase phase); }

class Crossing {
    private final List<Phase> plan;
    private final List<Listener> listeners = new ArrayList<>();
    private int now = 0, left, time = 0;

    Crossing(List<Phase> plan) {
        check(plan);
        this.plan = List.copyOf(plan);
        left = plan.get(0).seconds();
    }
    private static void check(List<Phase> plan) {
        for (int i = 0; i < plan.size(); i++) {
            Phase p = plan.get(i), next = plan.get((i + 1) % plan.size());
            long open = p.lights().values().stream().filter(x -> x != Light.RED).count();
            if (open > 1) refuse("two roads open in phase " + i);
            if (p.seconds() < 1) refuse("no time in phase " + i);
            p.lights().forEach((road, light) -> {
                if (!light.mayBecome(next.lights().get(road)))
                    refuse(road + ": wrong change after " + light);
            });
        }
    }
    private static void refuse(String why) { throw new IllegalArgumentException(why); }
    synchronized void listen(Listener l) { listeners.add(l); }
    synchronized Light light(String road) { return plan.get(now).lights().get(road); }

    synchronized void tick() {                            // called once a second
        time++;
        if (--left > 0) return;
        now = (now + 1) % plan.size();
        left = plan.get(now).seconds();
        for (Listener l : listeners) l.changed(time, plan.get(now));
    }
}
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum
from threading import Lock

class Light(Enum):
    RED = 0
    GREEN = 1
    YELLOW = 2

    def may_become(self, next_light: "Light") -> bool:
        return next_light is self or next_light.value == (self.value + 1) % 3

@dataclass(frozen=True)
class Phase:
    seconds: int
    lights: dict[str, Light]

Listener = Callable[[int, Phase], None]

class Crossing:
    def __init__(self, plan: list[Phase]) -> None:
        self._check(plan)
        self._plan = list(plan)
        self._listeners: list[Listener] = []
        self._now = 0
        self._left = plan[0].seconds
        self._time = 0
        self._lock = Lock()

    @staticmethod
    def _check(plan: list[Phase]) -> None:
        for i, p in enumerate(plan):
            next_phase = plan[(i + 1) % len(plan)]
            if sum(x is not Light.RED for x in p.lights.values()) > 1:
                raise ValueError(f"two roads open in phase {i}")
            if p.seconds < 1:
                raise ValueError(f"no time in phase {i}")
            for road, light in p.lights.items():
                if not light.may_become(next_phase.lights[road]):
                    raise ValueError(f"{road}: wrong change after {light.name}")

    def listen(self, listener: Listener) -> None:
        with self._lock:
            self._listeners.append(listener)

    def light(self, road: str) -> Light:
        with self._lock:
            return self._plan[self._now].lights[road]

    def tick(self) -> None:  # called once a second
        with self._lock:
            self._time += 1
            self._left -= 1
            if self._left > 0:
                return
            self._now = (self._now + 1) % len(self._plan)
            self._left = self._plan[self._now].seconds
            for listener in self._listeners:
                listener(self._time, self._plan[self._now])
```

The demo lets 14 seconds pass, and then tries two dangerous plans.

```java
Light R = Light.RED, G = Light.GREEN, Y = Light.YELLOW;
Crossing c = new Crossing(List.of(
    Phase.of(4, G, R), Phase.of(2, Y, R), Phase.of(1, R, R),
    Phase.of(3, R, G), Phase.of(2, R, Y), Phase.of(1, R, R)));
c.listen((time, p) -> System.out.println(time + " s: main " + p.lights().get("main")
    + ", side " + p.lights().get("side")));
for (int second = 1; second <= 14; second++) c.tick();
System.out.println("now main is " + c.light("main"));

for (List<Phase> bad : List.of(List.of(Phase.of(4, G, Y), Phase.of(1, R, R)),
                               List.of(Phase.of(4, G, R), Phase.of(1, R, R)))) {
    try { new Crossing(bad); }
    catch (IllegalArgumentException e) { System.out.println("refused: " + e.getMessage()); }
}
```
```python
def phase(seconds: int, main: Light, side: Light) -> Phase:
    return Phase(seconds, {"main": main, "side": side})

def screen(time: int, p: Phase) -> None:
    print(f"{time} s: main {p.lights['main'].name}, side {p.lights['side'].name}")

R, G, Y = Light.RED, Light.GREEN, Light.YELLOW
c = Crossing([phase(4, G, R), phase(2, Y, R), phase(1, R, R),
              phase(3, R, G), phase(2, R, Y), phase(1, R, R)])
c.listen(screen)
for _ in range(14):
    c.tick()
print(f"now main is {c.light('main').name}")

for bad in ([phase(4, G, Y), phase(1, R, R)], [phase(4, G, R), phase(1, R, R)]):
    try:
        Crossing(bad)
    except ValueError as e:
        print(f"refused: {e}")
```
```text
4 s: main YELLOW, side RED
6 s: main RED, side RED
7 s: main RED, side GREEN
10 s: main RED, side YELLOW
12 s: main RED, side RED
13 s: main GREEN, side RED
now main is GREEN
refused: two roads open in phase 0
refused: main: wrong change after GREEN
```

`tick()` is one second. There is no `sleep` in the logic, so the test runs at once. The real crossing has a clock that calls `tick`.

## Change: a button for walkers
A walker presses a button. The walkers' green must come in a moment when all cars are red. So the plan gets one more phase, "walk", that is **skipped** if nobody has pressed.

::activity The next phase, with a button
s:start@0,0 | go to next phase@1,0 | only on request?:d@2.4,0 | somebody pressed?:d@3.9,0
show it:ok@2.4,1.3 | skip it:dim@3.9,1.3
s > go to next phase
go to next phase > only on request?
only on request? > show it: no
only on request? > somebody pressed?: yes
somebody pressed? > show it: yes
somebody pressed? > skip it: no
skip it > go to next phase
::

`Phase` gets a field `onlyOnRequest`, and the button sets a flag that `tick` reads. The button is another thread, so it uses the same lock.

::stack What else the interviewer may ask
cols: new wish | what changes
{hot} An ambulance comes | never jump to green. Go on through yellow and "all red" first, then hold the green of its road
{tcp} Many crossings | one `Crossing` object each, with its own plan. A class `City` keeps them in a map
{tcp} A green wave along the main road | the same plan, but each crossing starts some seconds later
{tcp} Other times at night | a second plan, swapped in a moment when all are red
{warm} The light bulb is broken | safe mode: all blink yellow, a listener calls the service
::

## How to say it
> "All phases do the same with other data, so I use a list of phases and no state classes. The constructor checks the plan: never two open roads, only the right order of colours, no empty phases. So an unsafe crossing cannot be created. A clock calls tick every second, and listeners hear each change."

## The official words
| They say | It means |
| **Intersection** | Another word for the crossing |
| **Finite state machine** | A few states and fixed steps between them: red, green, yellow |
| **Invariant** | A rule that must always be true: only one road may drive |
| **Fail fast** | A bad plan is refused at once, when the object is made |
| **Observer pattern** | The city screen hears about each change |
| **Preemption** | The ambulance gets the crossing before it is its turn |

!! Same behaviour, different data: take a list, not a class for each state.
!! Check the safety rule once, in the constructor. An unsafe object must not exist.
!! Never jump: every change goes through yellow and a moment when all are red.

?? Why is there no class for each phase?
All phases do the same, they show lights for some seconds. Only the data is different, so a list of records is enough.
?? Where is it guaranteed that two roads never drive at once?
In the constructor. It walks through the whole plan and refuses it before the first second.
?? Why is there a phase in which all are red?
For cars that drove in late. The crossing must be empty before the other road starts.
?? How do you let the walkers cross only when somebody pressed the button?
With a phase that is marked "only on request". The next step skips it if the flag is not set.
?? What do you do when an ambulance comes?
Never switch directly to green. Go through yellow and all red, and then give green to its road and hold it.
