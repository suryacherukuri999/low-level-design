title: State diagrams: the life of one thing
sum: In which condition can a ticket, an order or a machine be, what may happen there, and what is forbidden.
words: uml state machine diagram state transition event guard action entry exit initial final enum status lifecycle finite state machine
code: ticket ticket
---
Some things have a **life**. An order is new, then paid, then sent. A machine waits, works, stops. What you may do with them depends on where they are in this life: a sent order cannot be cancelled any more. A **state diagram** shows this life for **one** thing.

> ex: A traffic light for people|It is red or green. If you press the button while it is red, it becomes green after a moment. If you press it while it is green, nothing happens. The same button, another state, another result.

## Two states and an arrow
::state The smallest life: a lamp
s:start@0,0 | Off@1,0 | On:ok@2.4,0
s > Off
Off > On: press
On > Off: press
::

- **State**: a condition that lasts for some time. Use an adjective or "is": *off*, *paid*, *waiting for money*. Not a verb.
- **Transition**: the arrow. It takes no time.
- **Event**: the text at the arrow. It is what happened from outside: *press*, *pay*, *time is over*.

## The life of a concert ticket
You reserve a ticket on a web page and have ten minutes to pay. Later you can give it back until 24 hours before the concert. At the door it is scanned.

::state Five states, five arrows, nothing else is allowed
s:start@0,0 | Reserved:hl@1,0 | Paid:ok@2.5,0 | Used@4,0
Expired:dim@1,1 | Refunded:dim@2.5,1
s > Reserved: reserve
Reserved > Paid: pay
Paid > Used: scan
Reserved > Expired: time over, or cancel
Paid > Refunded: cancel [24 h before]
::

What is **not** drawn is just as important: there is no arrow from Expired to Paid, none from Used to Refunded. The picture says no in all these cases.

## The text on an arrow has three parts
::note event [guard] / action
cancel || The **event**: what happened. Always there
[24 h before] || The **guard**: only if this is true. If not, the ticket stays where it is
/ send money back || The **action**: what we do on the way. Optional
::

So the full text of the last arrow would be: `cancel [24 h before] / send money back`.

There is one more helpful sign. Look at an audio guide in a museum. A state can say what happens every time you come in or go out:

::state What happens at the door of a state
s:start@0,0 | Waiting@1,0
Playing{entry / light off; exit / light on}:ok@2.8,0
s > Waiting
Waiting > Playing: start
Playing > Waiting: stop
Playing > Playing: louder
::

"Entry" and "exit" are useful when five arrows lead into the same state: you write the action once and not five times. The arrow back to the same box shows an event that does not change the state.

## The table finds the forgotten cases
Write states down and events across. Every field needs an answer, also if it is "not allowed".

::tables Five states times four events
[state and event] , pay, time over, scan, cancel
Reserved, Paid, Expired, no, Expired
Paid, no, stays, Used, Refunded
Used, no, stays, beep!, no
Expired, what now?, stays, no, no
Refunded, no, stays, no, no
::

Two fields are interesting. *Scan* a used ticket: somebody copied it, the door must beep. And *pay* an expired ticket: the money arrived one second too late!

::useq The late payment, a favourite question in interviews
Anna:actor | t: Ticket | bank: Bank
0>1: reserve
1-->0: 10 minutes
0>2: pay
0: slow network
1>1: time over, Expired
2>1: pay arrived
1-->2: refused, send it back
2-->0: money back
::

Without the table, nobody thinks of this. With it, you ask: "What should happen with money that comes too late?"

## Why not simply three booleans?
Beginners write `boolean paid, used, expired`. Three switches make 2 × 2 × 2 = 8 combinations, but only a few make sense. What is a ticket that is not paid, but used?

::cells Eight combinations, four of them are real
row paid: no:ok, yes:ok, yes:ok, no:hot, no:ok, yes:hot, yes:hot, no:hot
row used: no:ok, no:ok, yes:ok, yes:hot, no:ok, no:hot, yes:hot, yes:hot
row expired: no:ok, no:ok, no:ok, no:hot, yes:ok, yes:hot, yes:hot, yes:hot
row means: Reserved:ok, Paid:ok, Used:ok, ?:hot, Expired:ok, ?:hot, ?:hot, ?:hot
note: the red columns should be impossible, but the code allows them
::

One field with an [enum](enums.html) can never be in two states at once.

## From the picture to the code
Each box becomes a value of the enum. All arrows together become one small table.

```java
import java.util.*;

enum State { RESERVED, PAID, USED, EXPIRED, REFUNDED }
enum Event { PAY, TIME_OVER, SCAN, CANCEL }

class Ticket {
    private static final Map<State, Map<Event, State>> ARROWS = Map.of(
        State.RESERVED, Map.of(Event.PAY, State.PAID,
                               Event.TIME_OVER, State.EXPIRED,
                               Event.CANCEL, State.EXPIRED),
        State.PAID, Map.of(Event.SCAN, State.USED,
                           Event.CANCEL, State.REFUNDED));

    private State state = State.RESERVED;

    State state() { return state; }

    /** true if the event was allowed here */
    boolean on(Event event, int hoursBefore) {
        State next = ARROWS.getOrDefault(state, Map.of()).get(event);
        if (next == null) return false;                              // no such arrow
        if (next == State.REFUNDED && hoursBefore < 24) return false;    // the guard
        state = next;
        return true;
    }
}
```
```python
from enum import Enum, auto

class State(Enum):
    RESERVED = auto()
    PAID = auto()
    USED = auto()
    EXPIRED = auto()
    REFUNDED = auto()

class Event(Enum):
    PAY = auto()
    TIME_OVER = auto()
    SCAN = auto()
    CANCEL = auto()

class Ticket:
    _ARROWS: dict[State, dict[Event, State]] = {
        State.RESERVED: {Event.PAY: State.PAID,
                         Event.TIME_OVER: State.EXPIRED,
                         Event.CANCEL: State.EXPIRED},
        State.PAID: {Event.SCAN: State.USED,
                     Event.CANCEL: State.REFUNDED},
    }

    def __init__(self) -> None:
        self.state = State.RESERVED

    def on(self, event: Event, hours_before: int) -> bool:
        """True if the event was allowed here."""
        nxt = self._ARROWS.get(self.state, {}).get(event)
        if nxt is None:
            return False  # no such arrow
        if nxt is State.REFUNDED and hours_before < 24:
            return False  # the guard
        self.state = nxt
        return True
```

```java
Ticket t = new Ticket();
System.out.println(t.on(Event.SCAN, 0) + " " + t.state());
System.out.println(t.on(Event.PAY, 100) + " " + t.state());
System.out.println(t.on(Event.CANCEL, 5) + " " + t.state());
System.out.println(t.on(Event.SCAN, 0) + " " + t.state());
System.out.println(t.on(Event.SCAN, 0) + " " + t.state());
```
```python
def show(ok: bool, t: Ticket) -> None:
    print("true" if ok else "false", t.state.name)

t = Ticket()
show(t.on(Event.SCAN, 0), t)
show(t.on(Event.PAY, 100), t)
show(t.on(Event.CANCEL, 5), t)
show(t.on(Event.SCAN, 0), t)
show(t.on(Event.SCAN, 0), t)
```
```text
false RESERVED
true PAID
false PAID
true USED
false USED
```

The whole life stands in one place, and there is no long chain of `if`. When every state also needs its **own behaviour**, give each one a class: that is the [State pattern](state.html).

## How to draw one
::steps Four steps, two minutes
Find the thing with a life | Its status changes and its rules change with it | order, ticket, machine
Write the states | Adjectives, three to seven of them | reserved, paid
Draw the good life first | From the start dot to the end | reserve, pay, scan
Add the bad ends | Time over, cancelled, broken | the table shows gaps
::

> tip: In design questions|Use it for the [vending machine](design-vending-machine.html), the [elevator](design-elevator.html), an order, a booking, a payment. Say: "Let me draw the states first, then the rules are clear." It takes two minutes and interviewers like it.

## The official words
| They say | It means |
| **Finite state machine (FSM)** | A fixed number of states, and rules for moving between them |
| **Initial state, final state** | Where the life begins, and where nothing can follow any more |
| **Lifecycle** | The whole life of one object |
| **Self-transition** | An arrow back to the same state, such as "louder" |
| **Illegal transition** | A step that has no arrow, such as expired to paid |

!! A state diagram shows the life of one thing: boxes are conditions, arrows are events.
!! What has no arrow is not allowed. A table of states and events finds the forgotten cases.
!! One enum field is better than three booleans, because impossible mixtures cannot happen.

?? What is the difference between a state and an event?
A state lasts for some time, such as "paid". An event happens in a moment, such as "pay".
?? What do the square brackets on an arrow mean?
A guard. The arrow is only taken if this condition is true.
?? Why are three booleans worse than one enum?
They allow combinations that make no sense, such as used but not paid. An enum has exactly one value at a time.
?? How do you find forgotten cases?
With a table: states down, events across. Every field needs an answer.
?? When do you use the State pattern instead of a table?
When each state has its own behaviour, not only another next state.
