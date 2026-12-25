title: What design patterns are, and what they are not
sum: Where the 23 famous patterns come from, how to read one, how to find the right one, and how not to overdo it.
words: design patterns introduction gang of four gof history 23 patterns three families when to use roles intent name problem solution overuse
code: classes line
---
A **design pattern** is a name for a good solution to a problem that comes again and again. In the [overview](patterns-overview.html) you saw 15 of them in short. The next lessons take them one by one. Before that, this page explains how to **read** a pattern and how to **choose** one.

> ex: Dance steps|Two people who have never met can dance a waltz together. They both know the name and the steps. Nobody copies the other one: each couple has its own size, room and music. A pattern is such a dance: a shared idea, danced with your own classes.

## Where they come from
The idea comes from houses! The architect Christopher Alexander wrote a book in 1977 about patterns in towns and buildings, such as "a window place to sit". In 1994, four programmers did the same for software: Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides. Their book *Design Patterns* describes 23 of them. People call the four authors the **Gang of Four**, or GoF.

::stack The 23 patterns, and where to find them here
cols: Family | Question | Patterns
{app} Creational (5) | Who makes the object? | [Singleton](singleton.html), [Builder](builder.html), [Factory method](factory-method.html), [Abstract factory](abstract-factory.html), [Prototype](prototype.html)
{tcp} Structural (7) | How are objects put together? | [Adapter](adapter.html), [Facade](facade.html), [Decorator](decorator.html), [Composite](composite.html), [Proxy](proxy.html), [Bridge](bridge.html), [Flyweight](flyweight.html)
{ip} Behavioural (11) | How do objects work together? | [Strategy](strategy.html), [Observer](observer.html), [Iterator](iterator.html), [Command](command.html), [State](state.html), [Template method](template-method.html), [Chain of responsibility](chain-of-responsibility.html), [Visitor](visitor.html), [Mediator](mediator.html), [Memento](memento.html), Interpreter
::

The last one, *Interpreter*, is a way to run small languages. It is very rare in interviews and has no lesson here. Later chapters add useful patterns that are not in the book, such as [Repository](repository.html).

## The four parts of every pattern
::stack How to read a pattern, with Strategy as the example
cols: Part | What it says | Strategy
{eth} Name | One word that everybody knows | "Strategy"
{hot} Problem | What hurts without it | A rule changes often and sits in a long if-chain
{good} Solution | Which roles exist and who knows whom | One interface, one class per rule
{warm} Price | What you pay | More classes, one more jump when reading
::

Learn the **problem** first. If you only learn the solution, you will see nails everywhere because you hold a hammer.

## Roles, not names
A pattern describes **roles**, like in a theatre play. You give the roles to your own classes.

::uml The play: roles from the book
Context@0,0 | - strategy
interface Strategy@1.3,0 | + execute()
ConcreteA@0.8,1 | ConcreteB@1.8,1
Context --> Strategy
ConcreteA ..|> Strategy
ConcreteB ..|> Strategy
::

::uml Your actors: names from your problem
GiftShop@0,0 | - wrap: Wrapping
interface Wrapping@1.3,0 | + cents(gift): int
PaperWrap@0.8,1 | BoxWrap@1.8,1
GiftShop --> Wrapping
PaperWrap ..|> Wrapping
BoxWrap ..|> Wrapping
::

Do not call your interface `Strategy`. Call it what it is: `Wrapping`. The word "strategy" belongs in your explanation, not into the class name.

## A pattern can be one line
A pattern is an idea. How it looks depends on the language. Here is the same idea, "hand the rule in from outside", once with classes:

```java
interface Wrapping { int cents(int giftCents); }

class PaperWrap implements Wrapping {
    @Override public int cents(int giftCents) { return 200; }
}
class BoxWrap implements Wrapping {
    @Override public int cents(int giftCents) { return giftCents / 10; }
}

class GiftShop {
    int total(int giftCents, Wrapping w) { return giftCents + w.cents(giftCents); }
}

GiftShop shop = new GiftShop();
System.out.println(shop.total(5000, new PaperWrap()));
System.out.println(shop.total(5000, new BoxWrap()));
```
```python
from abc import ABC, abstractmethod

class Wrapping(ABC):
    @abstractmethod
    def cents(self, gift_cents: int) -> int: ...

class PaperWrap(Wrapping):
    def cents(self, gift_cents: int) -> int:
        return 200

class BoxWrap(Wrapping):
    def cents(self, gift_cents: int) -> int:
        return gift_cents // 10

class GiftShop:
    def total(self, gift_cents: int, w: Wrapping) -> int:
        return gift_cents + w.cents(gift_cents)

shop = GiftShop()
print(shop.total(5000, PaperWrap()))
print(shop.total(5000, BoxWrap()))
```
```text
5200
5500
```

And once with functions, which modern languages can hand around like values:

```java
import java.util.*;
import java.util.function.*;

class SmallShop {
    int total(int giftCents, IntUnaryOperator wrap) {
        return giftCents + wrap.applyAsInt(giftCents);
    }
}

SmallShop shop = new SmallShop();
System.out.println(shop.total(5000, gift -> 200));
System.out.println(shop.total(5000, gift -> gift / 10));

List<String> names = new ArrayList<>(List.of("Cara", "Ben", "Anna"));
names.sort(Comparator.comparing(String::length));          // sorting with a handed-in rule
System.out.println(names);
```
```python
from collections.abc import Callable

class SmallShop:
    def total(self, gift_cents: int, wrap: Callable[[int], int]) -> int:
        return gift_cents + wrap(gift_cents)

shop = SmallShop()
print(shop.total(5000, lambda gift: 200))
print(shop.total(5000, lambda gift: gift // 10))

names = ["Cara", "Ben", "Anna"]
names.sort(key=len)  # sorting with a handed-in rule
print("[" + ", ".join(names) + "]")
```
```text
5200
5500
[Ben, Cara, Anna]
```

You use patterns every day without the name: every `for` loop is an [Iterator](iterator.html), and sorting with your own rule is a Strategy.

## Finding the right one: start from the pain
::steps From the problem to the name
What hurts, or what will change? | Say it in one plain sentence | "new prices every month"
Is there a simple way? | A method, a field, a table may be enough | often it is
Which pattern has this problem? | Compare the problem, not the drawing | Strategy
Give the roles to your classes | With names from your topic | `PriceRule`
Say the price aloud | "Two classes more, but no if-chain" | trade-off
::

## The same drawing, another purpose
Some patterns look alike in a class diagram. What differs is the **purpose**.

::tables Patterns that look like twins
[twins] The drawing, Pattern, The purpose
one object holds an interface, Strategy, choose a rule from outside
one object holds an interface, State, the object changes its own behaviour
one object holds an interface, Bridge, two things vary on their own
one object wraps another, Adapter, change the shape of the socket
one object wraps another, Decorator, add something
one object wraps another, Proxy, control the way to it
::

So in an interview, always say the purpose: "I wrap the sender to add retries, that is a decorator."

## Pattern fever
After learning patterns, many people build a factory for a factory. The result has more boxes than ideas.

::flow Two ways to print "hello"
You:c@0,0 | print:ok@1,0
You#2:c@0,1 | PrinterFactory:x@1,1 | PrintStrategy:x@2,1
print#2:ok@1,2 | HelloCommand:x@2,2
You > print
You#2 > PrinterFactory
PrinterFactory > PrintStrategy
PrintStrategy > HelloCommand
HelloCommand > print#2
::

A pattern is a **medicine**. You take it when something hurts, not because the bottle looks nice. [KISS](kiss.html) and [YAGNI](yagni.html) come first.

> tip: What interviewers want to hear|Not the name alone. "This is a Factory" is weak. "New vehicle types will come, so I create them in one place, that is a factory" is strong: problem, solution, name, in this order.

## The official words
| They say | It means |
| **Intent** | The purpose of a pattern in one sentence |
| **Consequences** | The book's word for what you win and what you pay |
| **Anti-pattern** | A popular solution that makes things worse |
| **Idiom** | A small trick of one language, such as `with` in Python |
| **Overengineering** | The official name for pattern fever |

!! A pattern is a known problem with a known solution and a name. It is not finished code.
!! I start from the problem, then look for the pattern, never the other way round.
!! Classes get names from my topic. The pattern name belongs in the explanation.

?? What are the four parts of a pattern?
Name, problem, solution and price.
?? Who are the Gang of Four?
The four authors of the book Design Patterns from 1994, which describes 23 patterns.
?? Strategy and State have the same drawing. How do you tell them apart?
By the purpose. With Strategy somebody chooses the rule from outside. With State the object changes its behaviour itself.
?? Should a class be called `WrappingStrategy`?
Better call it what it is, such as `Wrapping`. The pattern name belongs in the explanation.
?? What do you say first in an interview: the name or the problem?
The problem. Then the solution, and the name at the end.
