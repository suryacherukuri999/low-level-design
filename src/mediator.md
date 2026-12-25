title: Mediator: everybody talks to one in the middle
sum: When many objects influence each other, put the rules into one object in the middle. And how to stop it from growing too big.
words: mediator pattern hub coordinator colleagues decouple many to many chat room air traffic control event god class controller
code: hub hub
---
Ten objects that all talk to each other are hard to understand. The **mediator** pattern forbids it: everybody talks only to **one object in the middle**, and this one decides what happens next.

> ex: The tower of an airport|Twenty planes want to land. They do not call each other: "You first?" "No, you!" Every pilot speaks only with the tower. The tower knows all planes and all rules. A new plane needs only one number: the one of the tower.

## The problem: everybody knows everybody
A smart home. If somebody comes in, the lamp goes on. If a window is open, the heating goes down. If everybody leaves, all goes off. When the devices call each other, it looks like this:

::flow Each device calls the others
Door:s@0,0 | Lamp:s@2,0
Window:s@0,1.4 | Heating:s@2,1.4
Door => Lamp: on, off
Door => Window: still open?
Door => Heating: warmer
Window => Heating: colder
::

- The door class knows lamps, windows and heating. You cannot sell it alone.
- Where is the rule "heating off when a window is open"? Half in the window, half in the door.
- A sixth device must be connected to five others.

::plot Lines between the devices
x: devices
y: lines
xt: 2=2, 4=4, 6=6, 8=8, 10=10
yt: 10=10, 20=20, 30=30, 45=45
line everybody with everybody [hot]: 2 1, 4 6, 6 15, 8 28, 10 45
line one in the middle [good]: 2 2, 4 4, 6 6, 8 8, 10 10
::

With 10 devices there are up to 45 lines, against 10 with one in the middle. The formula is n × (n − 1) / 2.

## The pattern
::uml The devices know only the hub
interface Hub:hl@1.6,0 | + tell(e: Event)
HomeHub:hl@1.6,1 | - somebodyHome: boolean | - windowOpen: boolean | + tell(e: Event) | - applyRules()
Door@0,0 | + enter() | + leave()
Window@0,1 | + open() | + close()
Lamp@3.2,0.4 | + turn(on: boolean)
Heating@3.2,1.4 | + set(degrees: int)
HomeHub ..|> Hub
Door --> Hub: tells
Window --> Hub: tells
HomeHub --> Lamp: switches
HomeHub --> Heating: sets
::

- **Colleagues**: the devices. They do their own work and report what happened.
- **Mediator**: the hub. It knows the state of the house and all rules.

```java
enum Event { SOMEBODY_CAME, ALL_LEFT, WINDOW_OPENED, WINDOW_CLOSED }

interface Hub { void tell(Event e); }

class Door {
    private final Hub hub;
    Door(Hub hub) { this.hub = hub; }
    void enter() { hub.tell(Event.SOMEBODY_CAME); }
    void leave() { hub.tell(Event.ALL_LEFT); }
}
class Window {
    private final Hub hub;
    Window(Hub hub) { this.hub = hub; }
    void open() { hub.tell(Event.WINDOW_OPENED); }
    void close() { hub.tell(Event.WINDOW_CLOSED); }
}
class Lamp {
    private boolean on;
    void turn(boolean on) { this.on = on; }
    @Override public String toString() { return on ? "lamp on" : "lamp off"; }
}
class Heating {
    private int degrees = 17;
    void set(int degrees) { this.degrees = degrees; }
    @Override public String toString() { return "heating " + degrees; }
}

class HomeHub implements Hub {
    private final Lamp lamp;
    private final Heating heating;
    private boolean somebodyHome = false, windowOpen = false;
    HomeHub(Lamp lamp, Heating heating) { this.lamp = lamp; this.heating = heating; }

    @Override public void tell(Event e) {
        switch (e) {
            case SOMEBODY_CAME -> somebodyHome = true;
            case ALL_LEFT -> somebodyHome = false;
            case WINDOW_OPENED -> windowOpen = true;
            case WINDOW_CLOSED -> windowOpen = false;
        }
        applyRules();
    }

    private void applyRules() {                           // all rules of the house: here
        lamp.turn(somebodyHome);
        heating.set(windowOpen ? 5 : somebodyHome ? 21 : 17);
    }
}
```
```python
from enum import Enum, auto
from typing import Protocol

class Event(Enum):
    SOMEBODY_CAME = auto()
    ALL_LEFT = auto()
    WINDOW_OPENED = auto()
    WINDOW_CLOSED = auto()

class Hub(Protocol):
    def tell(self, e: Event) -> None: ...

class Door:
    def __init__(self, hub: Hub) -> None:
        self._hub = hub
    def enter(self) -> None:
        self._hub.tell(Event.SOMEBODY_CAME)
    def leave(self) -> None:
        self._hub.tell(Event.ALL_LEFT)

class Window:
    def __init__(self, hub: Hub) -> None:
        self._hub = hub
    def open(self) -> None:
        self._hub.tell(Event.WINDOW_OPENED)
    def close(self) -> None:
        self._hub.tell(Event.WINDOW_CLOSED)

class Lamp:
    def __init__(self) -> None:
        self._on = False
    def turn(self, on: bool) -> None:
        self._on = on
    def __str__(self) -> str:
        return "lamp on" if self._on else "lamp off"

class Heating:
    def __init__(self) -> None:
        self._degrees = 17
    def set(self, degrees: int) -> None:
        self._degrees = degrees
    def __str__(self) -> str:
        return f"heating {self._degrees}"

class HomeHub:
    def __init__(self, lamp: Lamp, heating: Heating) -> None:
        self._lamp = lamp
        self._heating = heating
        self._somebody_home = False
        self._window_open = False

    def tell(self, e: Event) -> None:
        match e:
            case Event.SOMEBODY_CAME:
                self._somebody_home = True
            case Event.ALL_LEFT:
                self._somebody_home = False
            case Event.WINDOW_OPENED:
                self._window_open = True
            case Event.WINDOW_CLOSED:
                self._window_open = False
        self._apply_rules()

    def _apply_rules(self) -> None:  # all rules of the house: here
        self._lamp.turn(self._somebody_home)
        warm = 21 if self._somebody_home else 17
        self._heating.set(5 if self._window_open else warm)
```

```java
Lamp lamp = new Lamp();
Heating heating = new Heating();
Hub hub = new HomeHub(lamp, heating);
Door door = new Door(hub);
Window window = new Window(hub);

door.enter();
System.out.println("came in:      " + lamp + ", " + heating);
window.open();
System.out.println("window open:  " + lamp + ", " + heating);
door.leave();
System.out.println("all left:     " + lamp + ", " + heating);
window.close();
System.out.println("window shut:  " + lamp + ", " + heating);
```
```python
lamp = Lamp()
heating = Heating()
hub = HomeHub(lamp, heating)
door = Door(hub)
window = Window(hub)

door.enter()
print(f"came in:      {lamp}, {heating}")
window.open()
print(f"window open:  {lamp}, {heating}")
door.leave()
print(f"all left:     {lamp}, {heating}")
window.close()
print(f"window shut:  {lamp}, {heating}")
```
```text
came in:      lamp on, heating 21
window open:  lamp on, heating 5
all left:     lamp off, heating 5
window shut:  lamp off, heating 17
```

::useq The window only says what happened. The hub decides
w: Window | hub: HomeHub | h: Heating | l: Lamp
0>1: tell(WINDOW_OPENED)
1>1: windowOpen = true
1>3: turn(true)
3-->1: ok
1>2: set(5)
2-->1: ok
1-->0: ok
::

The rule about the heating is **one line** now. "Not above 19 at night" is another condition in the same place. And the door can be sold alone: it only needs somebody with a method `tell`.

::stack All rules on one page
cols: somebody home? | window shut | window open
{good} yes | lamp on, 21 degrees | lamp on, 5 degrees
{plain} no | lamp off, 17 degrees | lamp off, 5 degrees
::

## The danger: the hub learns too much
All rules land in the middle. After two years the hub has 3,000 lines. Then nothing was won: one big tangle instead of many small ones.

1. Split by topic: a light hub, a climate hub.
2. Keep the hub for **decisions**. The work itself (how to dim a lamp) stays in the device.
3. Only use a mediator when objects really influence **each other**. If one tells and many listen, take an [observer](observer.html).

## Mediator, observer or facade?
::stack Three objects in the middle
cols: pattern | direction | does it decide?
{good} Mediator | many talk to it, it talks back to many | yes, it holds the rules
{tcp} Observer | one tells, many listen | no, everybody decides alone
{tcp} Facade | you talk to it, it talks to many | no, it only makes things easy
::

::flow Where the arrows go
zone mediator@0,0,1,2
zone facade@2.2,0,3.3,2
A:s@0,0 | B:s@0,2 | Hub:hl@1,1 | C:s@1,0 | D:s@1,2
Front:hl@2.2,1 | X:s@3.3,0 | Y:s@3.3,1 | Z:s@3.3,2
A <> Hub
B <> Hub
C <> Hub
D <> Hub
Front > X
Front > Y
Front > Z
::

## In design questions
- **Chat group**: people send to the room, the room sends to all others.
- **Auction**: bidders do not know each other, the auction decides who leads.
- **Stock exchange**: buyers and sellers meet in the order book.
- **Elevators**: the floors call one controller, and this one chooses the lift.

You will build such an object in almost every design, often with the name *controller*, *service* or *manager*. It is good to know that this is a pattern with a known danger.

> tip: A sentence for the interview|"The lifts do not know each other. A dispatcher in the middle gets all calls and decides. I keep only the decision there, moving stays in the lift."

## The official words
| They say | It means |
| **Coordinator** | Another common name for the object in the middle |
| **Tight coupling** | Every device knows every other device |
| **Decouple** | To cut the direct connections between the devices |
| **God class** | A hub that has learned too much |
| **Many-to-many** | Everybody is connected with everybody |

!! The mediator stands in the middle: objects report to it, and it decides what the others do.
!! It turns many connections into one per object, and collects the rules in one place.
!! It must not do the work itself, otherwise it becomes a giant class.

?? What do the colleagues know?
Only the mediator, best through a small interface. They do not know each other.
?? How many lines are there between 10 objects, with and without a mediator?
Up to 45 without, 10 with it.
?? What is the main danger of the pattern?
All logic moves into the mediator and it grows into a giant class. Split it by topic and leave the work in the objects.
?? What is the difference between a mediator and an observer?
The mediator knows the rules and decides who does what. In the observer pattern the sender only tells, and each listener decides alone.
?? Name two design questions with a mediator.
For example a chat room, an auction, the controller of several elevators, or the order book of an exchange.
