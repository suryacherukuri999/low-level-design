title: State: the same button, another reaction
sum: When an object behaves differently in each phase of its life, give each phase a class of its own.
words: state pattern state machine transition context if else switch washing machine vending machine phase behaviour enum strategy
code: bad good good
---
Some objects behave differently at different times. You press the same button, and something else happens. The **state** pattern gives each phase its own small class. The object always holds the class of its present phase and lets it answer.

> ex: One button on a washing machine|The start button starts the washing when the machine is ready. During the washing, the same button makes a pause. In the pause it goes on. And at the end it does nothing, because first the clothes must come out. One button, four reactions.

## Draw the states first
::state The life of one wash
s:start@0,0 | READY:ok@1,0 | WASHING:hl@2.6,0 | DONE@4.2,0
PAUSED@2.6,1.3
s > READY
READY > WASHING: start
WASHING > DONE: time is up
WASHING > PAUSED: start
PAUSED > WASHING: start
DONE > READY: open the door
::

The machine has three events: somebody presses **start**, somebody pulls the **door**, or **time passes**. Write all combinations into a table. This finds the forgotten cases.

::stack What happens in which state?
cols: state | start button | pull the door
{good} Ready | begins, 40 minutes | opens
{hot} Washing | pause | locked
{warm} Paused | goes on | locked, there is water inside
{tcp} Done | "take the clothes out first" | opens, ready again
::

## The problem: every method asks for the state
```java
class WashingMachine {
    String state = "READY";
    int left = 0;

    void start() {
        if (state.equals("READY")) { state = "WASHING"; left = 40; }
        else if (state.equals("WASHING")) state = "PAUSED";
        else if (state.equals("PAUSED")) state = "WASHING";
        else System.out.println("take the clothes out first");
    }
    void openDoor() {
        if (state.equals("WASHING") || state.equals("PAUSED")) System.out.println("locked");
        else if (state.equals("DONE")) { System.out.println("opens"); state = "READY"; }
        else System.out.println("opens");
    }
    // pass(minutes), chooseProgram(), addSoap() ... all with the same four questions
}

WashingMachine m = new WashingMachine();
m.start();
m.openDoor();
System.out.println(m.state);
```
```python
class WashingMachine:
    def __init__(self) -> None:
        self.state = "READY"
        self.left = 0

    def start(self) -> None:
        if self.state == "READY":
            self.state = "WASHING"
            self.left = 40
        elif self.state == "WASHING":
            self.state = "PAUSED"
        elif self.state == "PAUSED":
            self.state = "WASHING"
        else:
            print("take the clothes out first")

    def open_door(self) -> None:
        if self.state in ("WASHING", "PAUSED"):
            print("locked")
        elif self.state == "DONE":
            print("opens")
            self.state = "READY"
        else:
            print("opens")
    # pass_time(minutes), choose_program(), add_soap() ... all with the same four questions

m = WashingMachine()
m.start()
m.open_door()
print(m.state)
```
```text
locked
WASHING
```

Now the machine gets a new phase, SOAKING. You must open **every** method and add a branch. If you forget one, the door opens and the water is on the floor.

::cells The rule for one state is spread over all methods
row start(): Ready, Washing:hot, Paused, Done
row openDoor(): Ready, Washing:hot, Paused, Done
row pass(): Ready, Washing:hot, Paused, Done
note: To understand "Washing", you read three places. With 6 states and 5 methods there are 30 branches
::

## The pattern: turn the table by 90 degrees
Take each **row** of the table and make it a class. All rules for "washing" are then in one place.

::uml Each state is a class with the same methods
WashingMachine:hl@0,0 | - state: State | + start() | + openDoor() | + pass(minutes)
interface State@1.9,0 | + start(): State | + openDoor(): State | + pass(minutes): State
record Ready@0.4,1.6
record Washing:new@1.4,1.6 | + left: int
record Paused@2.4,1.6 | + left: int
record Done@3.3,1.6
WashingMachine *--> 1 State: is in
Ready ..|> State
Washing ..|> State
Paused ..|> State
Done ..|> State
::

Each method returns the **next** state. So the arrows of the state picture stand in the code, one by one.

```java
interface State {
    State start();
    State openDoor();
    default State pass(int minutes) { return this; }      // mostly, time does nothing
    String show();
}

record Ready() implements State {
    public State start() { return new Washing(40); }
    public State openDoor() { System.out.println("  door opens"); return this; }
    public String show() { return "ready"; }
}
record Washing(int left) implements State {
    public State start() { return new Paused(left); }
    public State openDoor() { System.out.println("  door is locked"); return this; }
    @Override public State pass(int minutes) {
        return minutes < left ? new Washing(left - minutes) : new Done();
    }
    public String show() { return "washing, " + left + " min left"; }
}
record Paused(int left) implements State {
    public State start() { return new Washing(left); }
    public State openDoor() { System.out.println("  door is locked, water!"); return this; }
    public String show() { return "paused, " + left + " min left"; }
}
record Done() implements State {
    public State start() {
        System.out.println("  take the clothes out first");
        return this;
    }
    public State openDoor() { System.out.println("  door opens"); return new Ready(); }
    public String show() { return "done"; }
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

class State(ABC):
    @abstractmethod
    def start(self) -> "State": ...
    @abstractmethod
    def open_door(self) -> "State": ...
    @abstractmethod
    def show(self) -> str: ...
    def pass_time(self, minutes: int) -> "State":
        return self  # mostly, time does nothing

class Ready(State):
    def start(self) -> State:
        return Washing(40)
    def open_door(self) -> State:
        print("  door opens")
        return self
    def show(self) -> str:
        return "ready"

@dataclass(frozen=True)
class Washing(State):
    left: int
    def start(self) -> State:
        return Paused(self.left)
    def open_door(self) -> State:
        print("  door is locked")
        return self
    def pass_time(self, minutes: int) -> State:
        return Washing(self.left - minutes) if minutes < self.left else Done()
    def show(self) -> str:
        return f"washing, {self.left} min left"

@dataclass(frozen=True)
class Paused(State):
    left: int
    def start(self) -> State:
        return Washing(self.left)
    def open_door(self) -> State:
        print("  door is locked, water!")
        return self
    def show(self) -> str:
        return f"paused, {self.left} min left"

class Done(State):
    def start(self) -> State:
        print("  take the clothes out first")
        return self
    def open_door(self) -> State:
        print("  door opens")
        return Ready()
    def show(self) -> str:
        return "done"
```

Notice: only `Washing` and `Paused` have the field `left`. A ready machine has no "minutes left", so nobody can read a wrong number there.

The machine itself becomes very short. It is called the *context*: it holds the present state and passes the calls on.

```java
class WashingMachine {
    private State state = new Ready();
    void start() { change(state.start()); }
    void openDoor() { change(state.openDoor()); }
    void pass(int minutes) { change(state.pass(minutes)); }

    private void change(State next) {                     // the only place that changes it
        state = next;
        System.out.println(state.show());
    }
}

WashingMachine m = new WashingMachine();
m.start();
m.openDoor();
m.pass(15);
m.start();
m.start();
m.pass(25);
m.start();
m.openDoor();
```
```python
class WashingMachine:
    def __init__(self) -> None:
        self._state: State = Ready()
    def start(self) -> None:
        self._change(self._state.start())
    def open_door(self) -> None:
        self._change(self._state.open_door())
    def pass_time(self, minutes: int) -> None:
        self._change(self._state.pass_time(minutes))

    def _change(self, next_state: State) -> None:  # the only place that changes it
        self._state = next_state
        print(self._state.show())

m = WashingMachine()
m.start()
m.open_door()
m.pass_time(15)
m.start()
m.start()
m.pass_time(25)
m.start()
m.open_door()
```
```text
washing, 40 min left
  door is locked
washing, 40 min left
washing, 25 min left
paused, 25 min left
washing, 25 min left
done
  take the clothes out first
done
  door opens
ready
```

::useq The state object gives the answer, the machine only switches
b: Button | m: WashingMachine | w: Washing | p: Paused
0>1: start()
1>2: start()
new 2>3: create, 25 min left
2-->1: the Paused object
1>1: change(next)
1-->0: "paused, 25 min left"
::

A new phase SOAKING is now one new class, and one changed line in `Ready`: `start()` returns `Soaking` instead of `Washing`.

## Classes or an enum with a table?
::stack Three ways to write states
cols: way | good when | example
{plain} An enum and a table | You only need to know which step is allowed | Order: new, paid, sent
{tcp} An enum and a switch | Few states, one or two methods | Traffic light
{good} The state pattern | Each state reacts differently, or has data of its own | Vending machine, ATM, washing machine
::

The enum with a table is in [Enums](enums.html). In an interview, start with the enum. Change to classes when the `if` chains grow. Say this change aloud, it shows judgement.

## State or strategy?
The class diagrams look the same. The difference is who changes the inner object, and why.

::stack Same picture, different meaning
cols: | Strategy | State
{tcp} Question | How shall I do it? | In which phase am I?
{tcp} Who chooses | The caller, from outside | The state itself, step by step
{tcp} Do they know each other? | No, they are independent | Yes, one makes the next
{plain} Example | Cheapest first or best first | Ready, washing, paused, done
::

## In design questions
[Vending machine](design-vending-machine.html), [ATM](design-atm.html), [elevator](design-elevator.html), [traffic lights](design-traffic-lights.html), a parcel locker, an auction, an order. Whenever you hear "after ... it can only ...", draw the states first.

> warn: Two threads, one state|If two people act at the same time, both may read "READY" and both start. Reading the state and changing it must be one step under a lock. See [Locks](locks.html).

## The official words
| They say | It means |
| **Finite state machine (FSM)** | All phases and the arrows between them |
| **Transition** | The step from one phase to the next |
| **Concrete state** | The class for one phase, such as `Washing` |
| **Delegation** | The machine passes the call on to its present state |
| **Race condition** | Two people act at once, and both start from READY |

!! Each phase becomes a class with the same methods. The object holds the class of its present phase.
!! Each method returns the next state, so the arrows of the picture stand in the code.
!! Strategy is chosen from outside, a state changes itself.

?? When do you use the state pattern?
When an object reacts differently to the same call, depending on its phase, and the if chains repeat in many methods.
?? What does the context do?
It holds the present state object, passes the calls to it, and puts the next state in place.
?? Why do only Washing and Paused have the field for the minutes?
Only there it has a meaning. Data that belongs to a state lives in that state.
?? What is the difference between state and strategy?
A strategy is chosen by the caller and stays. A state changes to the next state by itself while the object lives.
?? When is an enum enough?
When you only check which steps are allowed and the reactions do not differ much.
