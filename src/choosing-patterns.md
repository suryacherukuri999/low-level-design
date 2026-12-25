title: Which pattern? From a sentence to the right one
sum: You know twenty patterns. Which one is meant here? Signals in the text, three questions, and when to use none.
words: choosing design patterns which pattern selection signals decision tree when to use overengineering strategy state observer factory decorator interview combine
code: three
---
Learning patterns is the easy half. The hard half is to notice: *here is one needed*. And the hardest: *here none is needed*. This lesson turns it round. We start with the **sentences** from the task and look for the pattern.

> ex: The tool box|Somebody learns the names of thirty tools by heart. Then a chair breaks. "Which tool?" A carpenter does not think of names. They look at the chair: "Something is loose, I need to tighten it." First the problem, then the tool.

## Three questions
::flow What kind of problem is it?
Something will change:hl@0,1.1
How objects are made?:p@1.7,0 | How objects are put together?:p@1.7,1.1 | Who decides, who is told?:p@1.7,2.2
factory, builder, singleton:s@3.5,0 | adapter, decorator, composite, facade:s@3.5,1.1 | strategy, state, observer, command:s@3.5,2.2
Something will change > How objects are made?
Something will change > How objects are put together?
Something will change > Who decides, who is told?
How objects are made? > factory, builder, singleton
How objects are put together? > adapter, decorator, composite, facade
Who decides, who is told? > strategy, state, observer, command
::

## Sentences and patterns
::stack Signals in the task
cols: the interviewer says | think of | because
{hot} "There are several ways to calculate the price" | [strategy](strategy.html) | one rule, exchangeable
{hot} "After payment it can only ..." | [state](state.html) | behaviour depends on the phase
{hot} "When X happens, inform A, B and C" | [observer](observer.html) | one tells many
{hot} "Later we will support other types" | [factory](factory-method.html) | one place that makes them
{tcp} "Users can add milk, sugar, wrapping" | [decorator](decorator.html) | extras in any combination
{tcp} "Undo", "history", "repeat" | [command](command.html) | an action as an object
{tcp} "Folders in folders", "teams in teams" | [composite](composite.html) | a tree
{tcp} "Use this old library" | [adapter](adapter.html) | two shapes that do not fit
{tcp} "First this check, then that one" | [chain](chain-of-responsibility.html) | small checks in a row
{plain} "Ten fields, most of them optional" | [builder](builder.html) | step by step
{plain} "Exactly one in the whole program" | [singleton](singleton.html), or better one object handed in | be careful
{plain} "All games run the same way, only ..." | [template method](template-method.html) | fixed order, open steps
::

Red means: these four cover most design questions. If you know only four patterns really well, take these.

## Three patterns that look alike
::flow Is it a strategy, a state or a decorator?
an object inside another one:hl@0,1
does it change by itself?:p@1.6,0 | is it wrapped around the other?:p@1.6,1 | chosen from outside?:p@1.6,2
state:ok@3.2,0 | decorator:ok@3.2,1 | strategy:ok@3.2,2
an object inside another one > does it change by itself?
an object inside another one > is it wrapped around the other?
an object inside another one > chosen from outside?
does it change by itself? > state
is it wrapped around the other? > decorator
chosen from outside? > strategy
::

## A walk through one task
The interviewer says: "Design the booking of a **sports hall**. There are badminton and football fields. In the evening it costs more. If somebody cancels, the next group on the waiting list is told. A booking is first held for ten minutes until it is paid."

Read it sentence by sentence:

::note Four sentences, four thoughts
There are badminton and football fields. || only the size and the price differ: an enum. No pattern
In the evening it costs more. || a rule that will change: strategy
If somebody cancels, the next group is told. || when ... then inform: observer
First held for ten minutes until it is paid. || phases: held, paid, cancelled. An enum and a small table are enough
::

Four sentences, but only **two** patterns. That is a normal and good result. Here they are, as small as possible:

```java
import java.util.*;
import java.util.function.*;

enum Field { BADMINTON(1200), FOOTBALL(6000); final int cents; Field(int c) { cents = c; } }
enum Status { HELD, PAID, CANCELLED }

interface PriceRule { int price(Field f, int hour); }     // strategy

class Booking {
    final String group; final Field field; final int hour;
    Status status = Status.HELD;                          // phases: an enum is enough
    Booking(String group, Field field, int hour) {
        this.group = group; this.field = field; this.hour = hour;
    }
}

class SportsHall {
    private final PriceRule rule;
    private final List<Consumer<Booking>> onCancel = new ArrayList<>();    // observer
    SportsHall(PriceRule rule) { this.rule = rule; }

    void whenCancelled(Consumer<Booking> listener) { onCancel.add(listener); }
    Booking hold(String group, Field field, int hour) {
        return new Booking(group, field, hour);
    }
    int pay(Booking b) {
        if (b.status != Status.HELD)
            throw new IllegalStateException("booking is " + b.status);
        b.status = Status.PAID;
        return rule.price(b.field, b.hour);
    }
    void cancel(Booking b) {
        b.status = Status.CANCELLED;
        onCancel.forEach(l -> l.accept(b));
    }
}

SportsHall hall = new SportsHall((f, hour) -> hour >= 18 ? f.cents * 3 / 2 : f.cents);
hall.whenCancelled(b ->
        System.out.println("to the waiting list: " + b.hour + ":00 is free"));

Booking anna = hall.hold("Anna's group", Field.BADMINTON, 19);
System.out.println("evening price: " + hall.pay(anna));
hall.cancel(anna);
try { hall.pay(anna); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum, auto

class Field(Enum):
    BADMINTON = 1200
    FOOTBALL = 6000

class Status(Enum):
    HELD = auto()
    PAID = auto()
    CANCELLED = auto()

PriceRule = Callable[[Field, int], int]  # strategy

@dataclass
class Booking:
    group: str
    field: Field
    hour: int
    status: Status = Status.HELD  # phases: an enum is enough

class SportsHall:
    def __init__(self, rule: PriceRule) -> None:
        self._rule = rule
        self._on_cancel: list[Callable[[Booking], None]] = []  # observer

    def when_cancelled(self, listener: Callable[[Booking], None]) -> None:
        self._on_cancel.append(listener)

    def hold(self, group: str, field: Field, hour: int) -> Booking:
        return Booking(group, field, hour)

    def pay(self, b: Booking) -> int:
        if b.status is not Status.HELD:
            raise RuntimeError(f"booking is {b.status.name}")
        b.status = Status.PAID
        return self._rule(b.field, b.hour)

    def cancel(self, b: Booking) -> None:
        b.status = Status.CANCELLED
        for listener in self._on_cancel:
            listener(b)

def evening_costs_more(field: Field, hour: int) -> int:
    return field.value * 3 // 2 if hour >= 18 else field.value

hall = SportsHall(evening_costs_more)
hall.when_cancelled(lambda b: print(f"to the waiting list: {b.hour}:00 is free"))

anna = hall.hold("Anna's group", Field.BADMINTON, 19)
print(f"evening price: {hall.pay(anna)}")
hall.cancel(anna)
try:
    hall.pay(anna)
except RuntimeError as e:
    print(e)
```
```text
evening price: 1800
to the waiting list: 19:00 is free
booking is CANCELLED
```

::uml The two patterns in the picture
SportsHall:hl@1.4,0 | + hold(...): Booking | + pay(b): int | + cancel(b)
interface PriceRule:new@0,1.1 | + price(field, hour): int
interface CancelListener:new@2.8,1.1 | + cancelled(b)
EveningPrice@0,2
WaitingList@2.8,2
SportsHall --> 1 PriceRule: strategy
SportsHall --> 0..* CancelListener: observer
EveningPrice ..|> PriceRule
WaitingList ..|> CancelListener
::

## When none is better
A pattern has a price: more classes, more names, one more step to follow. It pays only if the change really comes.

::plot Is a pattern worth it?
x: how many variants
y: work
xt: 1=1, 2=2, 3=3, 4=4, 5=5, 6=6
yt: 2=little, 8=much
line plain if [hot]: 1 1, 2 2, 3 3.6, 4 5.4, 5 7.4, 6 9.6
line pattern [good]: 1 3, 2 3.4, 3 3.8, 4 4.2, 5 4.6, 6 5
::

The numbers in this picture are only a feeling, but the rule behind it is used by many: with **one** variant write it directly, with **two** think, with **three** take the pattern.

::stack Signs that it is too much
cols: you see | better
{hot} An interface with one implementation, and no second one in sight | the class alone
{hot} A factory that contains only `new X()` | call `new X()`
{hot} A singleton "because there is only one parking lot" | make one object in `main` and hand it in
{hot} A state class with two states | a boolean or an enum
::

## How to say it
Three parts, two sentences: **where** it is, **what** it gives, **what** it costs.

> tip: A model sentence|"I put the price behind an interface, a strategy, because you said the rules differ in the evening. A new rule is then one new class. If there were only one price, I would not do it."

Never begin with the name: "I will use the observer pattern now." Begin with the need: "When a booking is cancelled, several others must know."

## The official words
| They say | It means |
| **Overengineering** | More structure than the task needs |
| **Trade-off** | What a pattern gives, and what it costs |
| **Encapsulate what varies** | Put the part that changes behind an interface |
| **Variation point** | The place where things will change, here the price |
| **Refactoring to patterns** | First simple code. The pattern comes when it is needed |

!! Start with the problem in the sentence, not with the list of patterns.
!! Strategy, state, observer and factory cover most questions.
!! One or two patterns in 45 minutes are normal. Say what each one gives and costs.

?? Which pattern fits "after payment it can only be cancelled"?
State, or an enum with a table of allowed steps if the behaviour is simple.
?? Which four patterns should you know best?
Strategy, state, observer and factory.
?? How do you see the difference between strategy and state in a task?
A strategy is chosen from outside. A state changes by itself while the object lives.
?? When is an interface with only one implementation too much?
When no second one is in sight. It adds a name and a step without any gain.
?? What are the three parts of a good sentence about a pattern?
Where it is used, what it gives, and what it costs.
